// SQLite persistence + all authoritative game rules. No HTTP here.
import { DatabaseSync } from '../demo/sqlite.js';
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from '../demo/crypto.js';
import { CARDS, CARD_BY_ID } from '../shared/tarot.js';
import { ITEM_BY_ID } from '../shared/catalog.js';
import {
  REWARDS, STARTER_IDS, DEFAULT_AVATAR, DEFAULT_ROOM, unlockedBy,
  validateAvatar, validateRoom, validateReading, cleanText,
} from '../shared/economy.js';
import { PETS } from '../shared/pets.js';
import { WEEKLY_POSITIONS, weekKey, weekTheme, isWeekKey } from '../shared/weekly.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL COLLATE NOCASE, pass_hash TEXT NOT NULL,
  avatar TEXT NOT NULL, room TEXT NOT NULL, location TEXT NOT NULL DEFAULT 'courtyard',
  pos TEXT, moonstones INTEGER NOT NULL DEFAULT 0, pet TEXT, status TEXT NOT NULL DEFAULT '',
  is_admin INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL DEFAULT 0,
  created_avatar INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, player_id INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS inventory (player_id INTEGER NOT NULL, item_id TEXT NOT NULL, count INTEGER NOT NULL,
  PRIMARY KEY (player_id, item_id));
CREATE TABLE IF NOT EXISTS readings (id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL, created_at INTEGER NOT NULL,
  data TEXT NOT NULL, photo TEXT);
CREATE TABLE IF NOT EXISTS reading_cards (reading_id INTEGER NOT NULL, player_id INTEGER NOT NULL, card_id TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS rc_player ON reading_cards(player_id);
CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY, reading_id INTEGER NOT NULL, player_id INTEGER NOT NULL,
  body TEXT NOT NULL, created_at INTEGER NOT NULL, rewarded INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS c_reading ON comments(reading_id);
CREATE TABLE IF NOT EXISTS ledger (id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL, delta INTEGER NOT NULL,
  reason TEXT NOT NULL, ref INTEGER, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL, kind TEXT NOT NULL,
  data TEXT NOT NULL, created_at INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL, kind TEXT NOT NULL,
  data TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS daily_cards (player_id INTEGER NOT NULL, day TEXT NOT NULL, card_id TEXT NOT NULL,
  reversed INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, PRIMARY KEY (player_id, day));
CREATE INDEX IF NOT EXISTS rc_card ON reading_cards(card_id);
CREATE TABLE IF NOT EXISTS weekly_draws (week TEXT NOT NULL, pos INTEGER NOT NULL, player_id INTEGER NOT NULL, card_id TEXT NOT NULL,
  reversed INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, PRIMARY KEY (week, pos), UNIQUE (week, player_id));
CREATE TABLE IF NOT EXISTS weekly_done (week TEXT PRIMARY KEY, completed_at INTEGER NOT NULL);
`;

export const MAX_PLAYERS = 5;

/** Lower-case and strip accents, for forgiving search. */
const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export class GameError extends Error {
  constructor(msg, status = 400) { super(msg); this.status = status; }
}

function hashPassword(pw) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(pw, salt, 32).toString('hex')}`;
}
function checkPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  const a = scryptSync(pw, Buffer.from(salt, 'hex'), 32), b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Local calendar day key, for daily caps. */
export function dayKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export class Store {
  constructor(path = ':memory:', { now = () => Date.now() } = {}) {
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
    this.db.exec(SCHEMA);
    this.now = now;
  }
  q(sql) { return this.db.prepare(sql); }
  tx(fn) {
    this.db.exec('BEGIN');
    try { const r = fn(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }

  // ---------- players & auth
  addPlayer(name, password, { admin = false } = {}) {
    name = String(name || '').trim();
    if (!/^[\p{L}\p{N} _'-]{1,20}$/u.test(name)) throw new GameError('name must be 1-20 letters/numbers');
    if (String(password || '').length < 4) throw new GameError('password must be at least 4 characters');
    const count = this.q('SELECT COUNT(*) n FROM players').get().n;
    if (count >= MAX_PLAYERS) throw new GameError(`the coven is full (${MAX_PLAYERS} players)`);
    return this.tx(() => {
      const r = this.q(`INSERT INTO players (name, pass_hash, avatar, room, created_at, is_admin, moonstones)
        VALUES (?,?,?,?,?,?,?)`).run(name, hashPassword(password), JSON.stringify(DEFAULT_AVATAR),
        JSON.stringify(DEFAULT_ROOM), this.now(), admin ? 1 : 0, 30);
      const id = Number(r.lastInsertRowid);
      for (const it of STARTER_IDS) this.grant(id, it, 1);
      this.ledger(id, 30, 'welcome');
      return id;
    });
  }
  setPassword(name, password) {
    if (String(password || '').length < 4) throw new GameError('password must be at least 4 characters');
    const r = this.q('UPDATE players SET pass_hash=? WHERE name=?').run(hashPassword(password), name);
    if (!r.changes) throw new GameError('no such player', 404);
    this.q('DELETE FROM sessions WHERE player_id=(SELECT id FROM players WHERE name=?)').run(name);
  }
  login(name, password) {
    const p = this.q('SELECT id, pass_hash FROM players WHERE name=?').get(String(name || '').trim());
    if (!p || !checkPassword(String(password || ''), p.pass_hash)) throw new GameError('wrong name or password', 401);
    const token = randomBytes(24).toString('hex');
    this.q('INSERT INTO sessions VALUES (?,?,?)').run(token, p.id, this.now());
    return { token, playerId: p.id };
  }
  logout(token) { this.q('DELETE FROM sessions WHERE token=?').run(token); }
  session(token) {
    if (!token) return null;
    const s = this.q('SELECT player_id FROM sessions WHERE token=?').get(token);
    return s ? s.player_id : null;
  }
  playerByName(name) { return this.q('SELECT id FROM players WHERE name=?').get(name)?.id ?? null; }
  setPet(playerId, petId) {
    if (petId !== null && !Object.hasOwn(PETS, petId)) throw new GameError('no such pet');
    this.q('UPDATE players SET pet=? WHERE id=?').run(petId, playerId);
  }

  // ---------- inventory & moonstones
  grant(pid, itemId, n = 1) {
    this.q(`INSERT INTO inventory VALUES (?,?,?) ON CONFLICT(player_id,item_id) DO UPDATE SET count=count+?`)
      .run(pid, itemId, n, n);
  }
  inventory(pid) {
    return new Map(this.q('SELECT item_id, count FROM inventory WHERE player_id=?').all(pid).map(r => [r.item_id, r.count]));
  }
  ledger(pid, delta, reason, ref = null) {
    this.q('INSERT INTO ledger (player_id, delta, reason, ref, created_at) VALUES (?,?,?,?,?)').run(pid, delta, reason, ref, this.now());
    if (reason !== 'welcome') this.q('UPDATE players SET moonstones=moonstones+? WHERE id=?').run(delta, pid);
  }
  rewardsToday(pid, reason) {
    const today = dayKey(this.now());
    return this.q('SELECT created_at FROM ledger WHERE player_id=? AND reason=? AND created_at>?')
      .all(pid, reason, this.now() - 2 * 86400e3).filter(r => dayKey(r.created_at) === today).length;
  }
  note(pid, kind, data) {
    this.q('INSERT INTO notes (player_id, kind, data, created_at) VALUES (?,?,?,?)').run(pid, kind, JSON.stringify(data), this.now());
  }
  event(pid, kind, data) {
    this.q('INSERT INTO events (player_id, kind, data, created_at) VALUES (?,?,?,?)').run(pid, kind, JSON.stringify(data), this.now());
  }

  stats(pid) {
    return {
      readings: this.q('SELECT COUNT(*) n FROM readings WHERE player_id=?').get(pid).n,
      // only thoughtful comments on distinct friends' readings count toward milestones
      comments: this.q(`SELECT COUNT(DISTINCT c.reading_id) n FROM comments c JOIN readings r ON r.id=c.reading_id
        WHERE c.player_id=? AND r.player_id<>? AND length(c.body)>=?`).get(pid, pid, REWARDS.commentMinChars).n,
      cards: new Set(this.q('SELECT DISTINCT card_id FROM reading_cards WHERE player_id=?').all(pid).map(r => r.card_id)),
      daily: this.q('SELECT COUNT(*) n FROM daily_cards WHERE player_id=?').get(pid).n,
      weekly: this.q('SELECT COUNT(*) n FROM weekly_draws w JOIN weekly_done d ON d.week=w.week WHERE w.player_id=?').get(pid).n,
    };
  }
  /** Grant any unlock-rule items not yet owned; returns newly granted ids and notifies. */
  syncUnlocks(pid) {
    const inv = this.inventory(pid);
    const fresh = [...unlockedBy(this.stats(pid))].filter(id => !inv.has(id));
    for (const id of fresh) { this.grant(pid, id, 1); this.note(pid, 'unlock', { item: id }); }
    return fresh;
  }

  buy(pid, itemId) {
    const it = ITEM_BY_ID[itemId];
    if (!it || it.price == null) throw new GameError('not for sale');
    return this.tx(() => {
      const p = this.q('SELECT moonstones FROM players WHERE id=?').get(pid);
      if (p.moonstones < it.price) throw new GameError(`you need ${it.price - p.moonstones} more Moonstones`);
      const inv = this.inventory(pid);
      if ((it.kind === 'wallpaper' || it.kind === 'flooring' || !['floor', 'rug', 'wall'].includes(it.kind)) && inv.get(itemId))
        throw new GameError('you already own that');
      this.ledger(pid, -it.price, 'buy');
      this.grant(pid, itemId, 1);
      return { moonstones: p.moonstones - it.price };
    });
  }

  // ---------- avatar / room / location
  saveAvatar(pid, av) {
    const clean = validateAvatar(av, new Set(this.inventory(pid).keys()));
    this.q('UPDATE players SET avatar=?, created_avatar=1 WHERE id=?').run(JSON.stringify(clean), pid);
    return clean;
  }
  saveRoom(pid, room) {
    const clean = validateRoom(room, this.inventory(pid));
    this.q('UPDATE players SET room=? WHERE id=?').run(JSON.stringify(clean), pid);
    return clean;
  }
  setLocation(pid, location, pos) {
    if (typeof location !== 'string' || location.length > 40) throw new GameError('bad location');
    const ok = v => Number.isFinite(v) && v >= 0 && v <= 512;
    const p = pos && ok(pos.x) && ok(pos.y) ? JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) }) : null;
    this.q('UPDATE players SET location=?, pos=?, last_seen=? WHERE id=?').run(location, p, this.now(), pid);
  }
  setStatus(pid, status) {
    this.q('UPDATE players SET status=? WHERE id=?').run(typeof status === 'string' ? status.trim().slice(0, 60) : '', pid);
  }
  touch(pid) { this.q('UPDATE players SET last_seen=? WHERE id=?').run(this.now(), pid); }

  publicPlayer(row) {
    return {
      id: row.id, name: row.name, avatar: JSON.parse(row.avatar), room: JSON.parse(row.room),
      location: row.location, pos: row.pos ? JSON.parse(row.pos) : null, pet: row.pet, status: row.status,
      lastSeen: row.last_seen, readings: this.q('SELECT COUNT(*) n FROM readings WHERE player_id=?').get(row.id).n,
      daily: this.dailyOf(row.id),
    };
  }
  players() { return this.q('SELECT * FROM players ORDER BY id').all().map(r => this.publicPlayer(r)); }

  me(pid) {
    const row = this.q('SELECT * FROM players WHERE id=?').get(pid);
    if (!row) throw new GameError('no such player', 404);
    const s = this.stats(pid);
    return {
      ...this.publicPlayer(row), moonstones: row.moonstones, isAdmin: !!row.is_admin,
      createdAvatar: !!row.created_avatar,
      inventory: Object.fromEntries(this.inventory(pid)),
      stats: { readings: s.readings, comments: s.comments, cards: [...s.cards], daily: s.daily, weekly: s.weekly },
      weekly: { drawn: !!this.q('SELECT 1 FROM weekly_draws WHERE week=? AND player_id=?').get(weekKey(this.now()), pid), count: this.q('SELECT COUNT(*) n FROM weekly_draws WHERE week=?').get(weekKey(this.now())).n },
      daily: this.dailyOf(pid), nudges: this.nudges(pid).length,
      rewardsToday: { reading: this.rewardsToday(pid, 'reading'), comment: this.rewardsToday(pid, 'comment') },
    };
  }
  // ---------- card of the day
  dailyOf(pid) {
    const r = this.q('SELECT card_id, reversed, note, created_at FROM daily_cards WHERE player_id=? AND day=?').get(pid, dayKey(this.now()));
    return r ? { card: r.card_id, reversed: !!r.reversed, note: r.note, at: r.created_at } : null;
  }
  drawDaily(pid) {
    const have = this.dailyOf(pid);
    if (have) return { ...have, reward: 0, already: true };
    return this.tx(() => {
      const card = CARDS[randomInt(CARDS.length)].id, reversed = randomInt(4) === 0;
      this.q('INSERT INTO daily_cards (player_id, day, card_id, reversed, created_at) VALUES (?,?,?,?,?)').run(pid, dayKey(this.now()), card, reversed ? 1 : 0, this.now());
      this.ledger(pid, REWARDS.daily, 'daily', null);
      this.event(pid, 'daily', { card });
      const unlocked = this.syncUnlocks(pid);
      return { ...this.dailyOf(pid), reward: REWARDS.daily, already: false, unlocked };
    });
  }
  dailyNote(pid, note) {
    if (typeof note !== 'string') throw new GameError('note must be text');
    const r = this.q('UPDATE daily_cards SET note=? WHERE player_id=? AND day=?').run(cleanText(note, 200), pid, dayKey(this.now()));
    if (!r.changes) throw new GameError("draw today's card first");
    return this.dailyOf(pid);
  }
  dailyHistory(pid, limit = 30) {
    return this.q('SELECT day, card_id card, reversed, note, created_at at FROM daily_cards WHERE player_id=? ORDER BY created_at DESC LIMIT ?')
      .all(pid, Math.max(1, Math.min(90, limit | 0))).map(r => ({ ...r, reversed: !!r.reversed }));
  }

  // ---------- the weekly Coven Spread
  /** Everyone who has been around in the last two weeks (at least 2), so one absent friend can't block the bonus. */
  weeklyNeeded() {
    const active = this.q('SELECT COUNT(*) n FROM players WHERE last_seen>=?').get(this.now() - 14 * 86400e3).n;
    const all = this.q('SELECT COUNT(*) n FROM players').get().n;
    return Math.min(WEEKLY_POSITIONS.length, all, Math.max(2, active));
  }
  weekly(week = null) {
    const now = weekKey(this.now());
    if (week != null && !isWeekKey(week)) throw new GameError('bad week');
    week = week || now;
    const draws = this.q('SELECT pos, player_id playerId, card_id card, reversed, note, created_at at FROM weekly_draws WHERE week=? ORDER BY pos').all(week).map(d => ({ ...d, reversed: !!d.reversed }));
    const done = this.q('SELECT completed_at FROM weekly_done WHERE week=?').get(week);
    const past = this.q(`SELECT w.week, COUNT(*) n, d.completed_at done FROM weekly_draws w LEFT JOIN weekly_done d ON d.week=w.week
      WHERE w.week<>? GROUP BY w.week ORDER BY w.week DESC LIMIT 12`).all(now).map(r => ({ week: r.week, n: r.n, complete: !!r.done }));
    return { week, current: week === now, theme: weekTheme(week), positions: WEEKLY_POSITIONS, needed: this.weeklyNeeded(), draws, complete: !!done, completedAt: done?.completed_at ?? null, past };
  }
  drawWeekly(pid) {
    const week = weekKey(this.now());
    return this.tx(() => {
      if (this.q('SELECT 1 FROM weekly_draws WHERE week=? AND player_id=?').get(week, pid)) throw new GameError('you already drew for this week’s spread');
      const taken = this.q('SELECT pos, card_id FROM weekly_draws WHERE week=?').all(week);
      if (taken.length >= WEEKLY_POSITIONS.length) throw new GameError('this week’s spread is full');
      const used = new Set(taken.map(t => t.card_id)), posTaken = new Set(taken.map(t => t.pos));
      const pos = WEEKLY_POSITIONS.findIndex((_, i) => !posTaken.has(i));
      const deck = CARDS.filter(c => !used.has(c.id));
      const card = deck[randomInt(deck.length)].id, reversed = randomInt(4) === 0;
      this.q('INSERT INTO weekly_draws (week, pos, player_id, card_id, reversed, created_at) VALUES (?,?,?,?,?,?)').run(week, pos, pid, card, reversed ? 1 : 0, this.now());
      this.ledger(pid, REWARDS.weekly, 'weekly');
      this.event(pid, 'weekly', { card, pos });
      for (const { id } of this.q('SELECT id FROM players WHERE id<>?').all(pid)) this.note(id, 'weekly_draw', { from: pid, card });
      let completed = false, mine = null;
      if (taken.length + 1 >= this.weeklyNeeded() && !this.q('SELECT 1 FROM weekly_done WHERE week=?').get(week)) {
        completed = true;
        this.q('INSERT INTO weekly_done VALUES (?,?)').run(week, this.now());
        for (const { player_id: p } of this.q('SELECT player_id FROM weekly_draws WHERE week=?').all(week)) {
          this.ledger(p, REWARDS.weeklyDone, 'weekly_done');
          if (p !== pid) this.note(p, 'weekly_done', { week, gift: REWARDS.weeklyDone });
          const u = this.syncUnlocks(p); if (p === pid) mine = u;
        }
      }
      const unlocked = mine ?? this.syncUnlocks(pid);
      return { ...this.weekly(week), drew: { pos, card, reversed }, reward: REWARDS.weekly + (completed ? REWARDS.weeklyDone : 0), completed, unlocked };
    });
  }
  weeklyNote(pid, note) {
    if (typeof note !== 'string') throw new GameError('note must be text');
    const r = this.q('UPDATE weekly_draws SET note=? WHERE week=? AND player_id=?').run(cleanText(note, 200), weekKey(this.now()), pid);
    if (!r.changes) throw new GameError('draw your card first');
    return this.weekly();
  }

  takeNotes(pid) {
    const rows = this.q('SELECT id, kind, data, created_at FROM notes WHERE player_id=? AND seen=0 ORDER BY id').all(pid);
    if (rows.length) this.q('UPDATE notes SET seen=1 WHERE player_id=? AND id<=?').run(pid, rows.at(-1).id);
    return rows.map(r => ({ id: r.id, kind: r.kind, ...JSON.parse(r.data), at: r.created_at }));
  }

  // ---------- readings
  postReading(pid, input, photo = null) {
    const r = validateReading(input);
    const last = this.q('SELECT MAX(created_at) t FROM readings WHERE player_id=?').get(pid).t;
    if (last && this.now() - last < REWARDS.readingCooldownMs) throw new GameError('the cards need a moment to settle. Try again in a minute', 429);
    return this.tx(() => {
      const res = this.q('INSERT INTO readings (player_id, created_at, data, photo) VALUES (?,?,?,?)')
        .run(pid, this.now(), JSON.stringify(r), photo);
      const id = Number(res.lastInsertRowid);
      for (const c of r.cards) this.q('INSERT INTO reading_cards VALUES (?,?,?)').run(id, pid, c.card);
      let reward = 0;
      if (this.rewardsToday(pid, 'reading') < REWARDS.readingDailyCap) { reward = REWARDS.reading; this.ledger(pid, reward, 'reading', id); }
      const unlocked = this.syncUnlocks(pid);
      this.event(pid, 'reading', { reading: id, title: r.title });
      return { id, reward, unlocked };
    });
  }
  readingRow(id) {
    const row = this.q('SELECT * FROM readings WHERE id=?').get(id);
    if (!row) throw new GameError('reading not found', 404);
    return row;
  }
  shapeReading(row, withComments = false) {
    const out = {
      id: row.id, playerId: row.player_id, createdAt: row.created_at, photo: row.photo, ...JSON.parse(row.data),
      commentCount: this.q('SELECT COUNT(*) n FROM comments WHERE reading_id=?').get(row.id).n,
    };
    delete out.followupSkip; // private to the owner's nudges
    if (withComments) out.comments = this.q('SELECT id, player_id playerId, body, created_at createdAt, rewarded FROM comments WHERE reading_id=? ORDER BY id').all(row.id).map(c => ({ ...c, rewarded: !!c.rewarded }));
    return out;
  }
  reading(id) { return this.shapeReading(this.readingRow(id), true); }
  readings({ player = null, before = null, limit = 20, card = null, q = null, spread = null, mood = null, deck = null, days = null } = {}) {
    limit = Number.isFinite(+limit) && +limit >= 1 ? Math.min(50, Math.floor(+limit)) : 20;
    player = Number.isInteger(+player) && player !== null && player !== '' ? +player : null;
    before = Number.isInteger(+before) && before !== null && before !== '' ? +before : null;
    if (card != null && card !== '' && !(typeof card === 'string' && Object.hasOwn(CARD_BY_ID, card))) return [];
    card = card || null;
    spread = typeof spread === 'string' && spread ? spread.slice(0, 20) : null;
    mood = typeof mood === 'string' && mood ? mood.slice(0, 20) : null;
    deck = typeof deck === 'string' && deck ? deck.slice(0, 40) : null;
    const since = Number.isFinite(+days) && +days > 0 ? this.now() - Math.min(3650, +days) * 86400e3 : null;
    const needle = typeof q === 'string' && q.trim() ? fold(q.trim()).slice(0, 60) : null;
    const sql = `SELECT * FROM readings WHERE (?1 IS NULL OR player_id=?1) AND (?2 IS NULL OR id<?2)
      AND (?3 IS NULL OR id IN (SELECT reading_id FROM reading_cards WHERE card_id=?3))
      AND (?4 IS NULL OR json_extract(data,'$.spread')=?4) AND (?5 IS NULL OR json_extract(data,'$.mood')=?5)
      AND (?6 IS NULL OR json_extract(data,'$.deck')=?6 COLLATE NOCASE) AND (?7 IS NULL OR created_at>=?7) ORDER BY id DESC`;
    const args = [player, before, card, spread, mood, deck, since];
    if (!needle) return this.q(`${sql} LIMIT ?8`).all(...args, limit).map(r => this.shapeReading(r));
    // Text search looks only at the words people wrote (and card names), never the JSON around them.
    const out = [];
    for (const row of this.q(sql).iterate(...args)) {
      const d = JSON.parse(row.data);
      const text = fold([d.title, d.question, d.interpretation, d.mood, d.deck, ...d.cards.flatMap(c => [c.note, c.label, CARD_BY_ID[c.card]?.name])].filter(Boolean).join('\n'));
      if (text.includes(needle)) { out.push(this.shapeReading(row)); if (out.length >= limit) break; }
    }
    return out;
  }
  /** Everything about one card: how often it came up, how often reversed, and where. */
  cardHistory(card, player = null) {
    if (typeof card !== 'string' || !Object.hasOwn(CARD_BY_ID, card)) throw new GameError('no such card', 404);
    const rows = this.q(`SELECT r.* FROM readings r WHERE r.id IN (SELECT reading_id FROM reading_cards WHERE card_id=?)
      AND (?2 IS NULL OR r.player_id=?2) ORDER BY r.id DESC`).all(card, player);
    let reversed = 0; const by = {};
    const list = rows.map(row => {
      const d = JSON.parse(row.data), c = d.cards.find(x => x.card === card);
      if (c?.reversed) reversed++;
      by[row.player_id] = (by[row.player_id] || 0) + 1;
      return { id: row.id, playerId: row.player_id, createdAt: row.created_at, title: d.title, spread: d.spread, position: c?.label, reversed: !!c?.reversed, note: c?.note || '' };
    });
    const daily = this.q('SELECT COUNT(*) n FROM daily_cards WHERE card_id=? AND (?2 IS NULL OR player_id=?2)').get(card, player).n;
    return { card, count: list.length, reversed, byPlayer: by, daily, readings: list.slice(0, 40) };
  }
  /** Owners can revise words (title, question, notes, reflection, mood). Cards and spread are fixed. */
  editReading(pid, id, input) {
    const row = this.readingRow(id);
    if (row.player_id !== pid) throw new GameError('not your reading', 403);
    const old = JSON.parse(row.data);
    if (!input || typeof input !== 'object') throw new GameError('bad edit');
    const notes = Array.isArray(input.notes) ? input.notes : [];
    const merged = validateReading({
      ...old, title: input.title ?? old.title, question: input.question ?? old.question,
      interpretation: input.interpretation ?? old.interpretation, mood: input.mood === undefined ? old.mood : input.mood,
      deck: input.deck === undefined ? old.deck : input.deck,
      cards: old.cards.map((c, i) => ({ ...c, note: typeof notes[i] === 'string' ? notes[i] : c.note })),
    });
    const same = ['title', 'question', 'interpretation', 'mood', 'deck'].every(k => (merged[k] ?? null) === (old[k] ?? null)) && merged.cards.every((c, i) => c.note === (old.cards[i].note || ''));
    if (same) return this.reading(id);
    merged.editedAt = this.now();
    if (old.followupSkip) merged.followupSkip = true;
    this.q('UPDATE readings SET data=? WHERE id=?').run(JSON.stringify(merged), id);
    return this.reading(id);
  }
  /** A player's journal at a glance: what comes up, how often, and how they feel about it. */
  journal(pid) {
    if (!this.q('SELECT 1 FROM players WHERE id=?').get(pid)) throw new GameError('no such player', 404);
    const rows = this.q('SELECT id, created_at, data FROM readings WHERE player_id=? ORDER BY id').all(pid);
    const cards = {}, suits = { major: 0, wands: 0, cups: 0, swords: 0, pentacles: 0 }, moods = {}, spreads = {}, decks = {}, months = {};
    let drawn = 0, reversed = 0, words = 0;
    const wc = s => (String(s || '').match(/\S+/g) || []).length;
    for (const r of rows) {
      const d = JSON.parse(r.data);
      words += wc(d.question) + wc(d.interpretation) + d.cards.reduce((n, c) => n + wc(c.note), 0);
      for (const c of d.cards) {
        const def = CARD_BY_ID[c.card]; if (!def) continue;
        drawn++; if (c.reversed) reversed++;
        cards[c.card] = (cards[c.card] || 0) + 1;
        suits[def.arcana === 'major' ? 'major' : def.suit]++;
      }
      if (d.mood) moods[d.mood] = (moods[d.mood] || 0) + 1;
      spreads[d.spread] = (spreads[d.spread] || 0) + 1;
      if (d.deck) { const k = Object.keys(decks).find(x => x.toLowerCase() === d.deck.toLowerCase()) ?? d.deck; decks[k] = (decks[k] || 0) + 1; }
      const m = new Date(r.created_at); const mk = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
      months[mk] = (months[mk] || 0) + 1;
    }
    const top = Object.entries(cards).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6).map(([card, n]) => ({ card, n }));
    // last 6 calendar months, oldest first, including empty ones
    const now = new Date(this.now()), perMonth = [];
    for (let k = 5; k >= 0; k--) {
      const m = new Date(now.getFullYear(), now.getMonth() - k, 1);
      const mk = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
      perMonth.push({ month: mk, n: months[mk] || 0 });
    }
    // card-of-the-day streaks (consecutive local days)
    const days = this.q('SELECT day FROM daily_cards WHERE player_id=?').all(pid).map(r => { const [y, mo, d] = r.day.split('-').map(Number); return new Date(y, mo - 1, d).getTime(); }).sort((a, b) => a - b);
    let best = 0, run = 0, prev = null;
    for (const t of days) { run = prev !== null && Math.round((t - prev) / 86400e3) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = t; }
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const current = prev !== null && Math.round((today - prev) / 86400e3) <= 1 ? run : 0;
    const followups = this.q('SELECT COUNT(*) n FROM comments c JOIN readings r ON r.id=c.reading_id WHERE c.player_id=? AND r.player_id=?').get(pid, pid).n;
    return {
      readings: rows.length, drawn, reversed, words, followups, top, suits, moods, spreads, decks, perMonth,
      unique: Object.keys(cards).length, first: rows[0]?.created_at ?? null,
      daily: { total: days.length, current, best },
    };
  }
  /** Your own readings from a while ago that have no follow-up yet: "how did it turn out?" */
  nudges(pid) {
    const now = this.now();
    return this.q(`SELECT r.* FROM readings r WHERE r.player_id=?1 AND r.created_at<=?2 AND r.created_at>=?3
      AND json_extract(r.data,'$.followupSkip') IS NULL
      AND NOT EXISTS (SELECT 1 FROM comments c WHERE c.reading_id=r.id AND c.player_id=?1) ORDER BY r.id DESC LIMIT 3`)
      .all(pid, now - REWARDS.nudgeAfterMs, now - 120 * 86400e3)
      .map(r => this.shapeReading(r));
  }
  skipNudge(pid, id) {
    const row = this.readingRow(id);
    if (row.player_id !== pid) throw new GameError('not your reading', 403);
    const d = JSON.parse(row.data); d.followupSkip = true;
    this.q('UPDATE readings SET data=? WHERE id=?').run(JSON.stringify(d), id);
    return { ok: true };
  }
  deleteReading(pid, id) {
    const row = this.readingRow(id);
    if (row.player_id !== pid) throw new GameError('not your reading', 403);
    this.tx(() => {
      this.q('DELETE FROM readings WHERE id=?').run(id);
      this.q('DELETE FROM reading_cards WHERE reading_id=?').run(id);
      this.q('DELETE FROM comments WHERE reading_id=?').run(id);
    });
    return row.photo; // caller removes file. Unlocks and Moonstones already earned are kept.
  }
  comment(pid, readingId, body) {
    body = cleanText(typeof body === 'string' ? body : '', 1000);
    const len = Array.from(body).length; // count characters, not UTF-16 units (emoji count once)
    if (!body) throw new GameError('write something first');
    const row = this.readingRow(readingId);
    return this.tx(() => {
      const own = row.player_id === pid;
      const already = this.q('SELECT 1 FROM comments WHERE reading_id=? AND player_id=? AND rewarded=1').get(readingId, pid);
      let reward = 0;
      const eligible = !own && !already && len >= REWARDS.commentMinChars
        && this.rewardsToday(pid, 'comment') < REWARDS.commentDailyCap;
      if (eligible) reward = REWARDS.comment;
      // a follow-up on your own reading, days later, once per reading
      const followup = own && !already && len >= REWARDS.followupMinChars && this.now() - row.created_at >= REWARDS.followupMinAgeMs;
      if (followup) reward = REWARDS.followup;
      const res = this.q('INSERT INTO comments (reading_id, player_id, body, created_at, rewarded) VALUES (?,?,?,?,?)')
        .run(readingId, pid, body, this.now(), reward ? 1 : 0);
      const id = Number(res.lastInsertRowid);
      if (reward) this.ledger(pid, reward, own ? 'followup' : 'comment', id);
      if (!own) {
        if (reward) this.ledger(row.player_id, REWARDS.commentReceived, 'comment_received', id);
        this.note(row.player_id, 'comment', { reading: readingId, from: pid, title: JSON.parse(row.data).title, gift: reward ? REWARDS.commentReceived : 0 });
      }
      const unlocked = this.syncUnlocks(pid);
      this.event(pid, 'comment', { reading: readingId, comment: id });
      return {
        id, reward, unlocked,
        followup: own && !!reward,
        why: reward ? null : own ? (already ? 'already' : len < REWARDS.followupMinChars ? 'short' : 'own') : already ? 'already' : len < REWARDS.commentMinChars ? 'short' : 'cap',
      };
    });
  }
  events(sinceId = 0) {
    return this.q('SELECT id, player_id playerId, kind, data, created_at at FROM events WHERE id>? ORDER BY id DESC LIMIT 50')
      .all(sinceId).map(e => ({ ...e, ...JSON.parse(e.data), data: undefined }));
  }
}

// Rules for rewards, unlocks and validation. Pure functions, no I/O: used by server (authoritative)
// and client (previews, progress bars).
import { ITEMS, ITEM_BY_ID, CLOTHING_SLOTS } from './catalog.js';
import { CARDS, SUITS, CARD_BY_ID, SPREAD_BY_ID } from './tarot.js';

const fail = msg => Object.assign(new Error(msg), { validation: true });

export const REWARDS = {
  daily: 3,
  reading: 15, readingDailyCap: 3, readingCooldownMs: 60e3,
  comment: 5, commentDailyCap: 10, commentMinChars: 15,
  commentReceived: 2,
  // a follow-up on your own reading at least 3 days later: once per reading
  followup: 3, followupMinAgeMs: 3 * 86400e3, followupMinChars: 15,
  nudgeAfterMs: 7 * 86400e3,
  // the weekly Coven Spread: a draw, and a bonus for everyone who drew once the spread is complete
  weekly: 5, weeklyDone: 10,
};

export const ROOM = { W: 14, H: 8, WALL_H: 3 }; // floor tiles, wall height in tiles
/** The room's door is at the bottom middle; these floor tiles (and the ones just inside) must stay free. */
export const DOOR_TILES = [[6, 7], [7, 7], [6, 6], [7, 6]];

/** stats: { readings, comments, cards: Set<cardId> } -> Set of item ids granted by unlock rules */
export function unlockedBy(stats) {
  const out = new Set();
  for (const it of ITEMS) if (it.unlock && ruleMet(it.unlock, stats)) out.add(it.id);
  return out;
}

export function ruleMet(rule, stats) {
  if (rule.readings != null) return stats.readings >= rule.readings;
  if (rule.comments != null) return stats.comments >= rule.comments;
  if (rule.daily != null) return (stats.daily || 0) >= rule.daily;
  if (rule.weekly != null) return (stats.weekly || 0) >= rule.weekly;
  if (rule.card) return stats.cards.has(rule.card);
  if (rule.suit) return CARDS.filter(c => c.suit === rule.suit).every(c => stats.cards.has(c.id));
  if (rule.majors != null) return CARDS.filter(c => c.arcana === 'major' && stats.cards.has(c.id)).length >= rule.majors;
  return false;
}

/** Progress toward a rule: { have, need, label } */
export function ruleProgress(rule, stats) {
  if (rule.readings != null) return { have: Math.min(stats.readings, rule.readings), need: rule.readings, label: `Post ${rule.readings} reading${rule.readings > 1 ? 's' : ''}` };
  if (rule.comments != null) return { have: Math.min(stats.comments, rule.comments), need: rule.comments, label: `Leave ${rule.comments} comments on friends' readings` };
  if (rule.daily != null) return { have: Math.min(stats.daily || 0, rule.daily), need: rule.daily, label: `Draw ${rule.daily} cards of the day` };
  if (rule.weekly != null) return { have: Math.min(stats.weekly || 0, rule.weekly), need: rule.weekly, label: `Complete ${rule.weekly} Coven Spreads together` };
  if (rule.card) return { have: stats.cards.has(rule.card) ? 1 : 0, need: 1, label: `Pull ${CARD_BY_ID[rule.card].name} in a reading` };
  if (rule.suit) {
    const suit = CARDS.filter(c => c.suit === rule.suit);
    const name = SUITS.find(s => s.id === rule.suit).name;
    return { have: suit.filter(c => stats.cards.has(c.id)).length, need: 14, label: `Pull every card of ${name}` };
  }
  if (rule.majors != null) {
    const have = CARDS.filter(c => c.arcana === 'major' && stats.cards.has(c.id)).length;
    return { have: Math.min(have, rule.majors), need: rule.majors, label: `Pull all ${rule.majors} Major Arcana` };
  }
  return { have: 0, need: 1, label: '???' };
}

export const STARTER_IDS = ITEMS.filter(i => i.starter).map(i => i.id);

export const DEFAULT_AVATAR = {
  skin: 2, hair: 'bob', hairColor: 3, eyes: 'round', eyeColor: 1,
  hat: null, top: 'top_tunic', bottom: 'bottom_skirt', outfit: null, shoes: 'shoes_boots', acc: null, cloak: null,
};
export const HAIR_STYLES = ['bob', 'long', 'bun', 'pixie', 'braids', 'curly', 'wavy', 'shaved', 'twintails', 'mohawk'];
export const EYE_STYLES = ['round', 'sleepy', 'bright', 'lashes'];
export const SKIN_TONES = 7, HAIR_COLORS = 10, EYE_COLORS = 6;

/** Returns a cleaned avatar or throws. owned: Set of item ids the player owns. */
export function validateAvatar(av, owned) {
  const out = { ...DEFAULT_AVATAR };
  const int = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  if (!av || typeof av !== 'object') throw fail('bad avatar');
  if (!int(av.skin, SKIN_TONES) || !int(av.hairColor, HAIR_COLORS) || !int(av.eyeColor, EYE_COLORS)) throw fail('bad colours');
  if (!HAIR_STYLES.includes(av.hair) || !EYE_STYLES.includes(av.eyes)) throw fail('bad style');
  Object.assign(out, { skin: av.skin, hair: av.hair, hairColor: av.hairColor, eyes: av.eyes, eyeColor: av.eyeColor });
  for (const slot of CLOTHING_SLOTS) {
    const id = av[slot] ?? null;
    if (id === null) { out[slot] = null; continue; }
    const it = ITEM_BY_ID[id];
    if (!it || it.kind !== slot) throw fail(`bad ${slot}`);
    if (!owned.has(id)) throw fail(`you don't own ${it.name}`);
    out[slot] = id;
  }
  if (out.outfit) { out.top = null; out.bottom = null; }
  return out;
}

export const DEFAULT_ROOM = {
  wallpaper: 'wp_plain', flooring: 'fl_planks',
  items: [
    { id: 'bed_simple', x: 1, y: 0, flip: false },
    { id: 'table_tarot', x: 7, y: 3, flip: false },
    { id: 'chair_wood', x: 6, y: 3, flip: false },
    { id: 'rug_round', x: 6, y: 5, flip: false },
    { id: 'lamp_candle', x: 4, y: 0, flip: false },
    { id: 'plant_fern', x: 12, y: 0, flip: false },
    { id: 'window_round', x: 6, y: 0, flip: false, wall: true },
  ],
};

/** inventory: Map id -> count owned. Returns cleaned room or throws. */
export function validateRoom(room, inventory) {
  if (!room || typeof room !== 'object' || !Array.isArray(room.items)) throw fail('bad room');
  if (room.items.length > 120) throw fail('too many items');
  const wp = ITEM_BY_ID[room.wallpaper], fl = ITEM_BY_ID[room.flooring];
  if (!wp || wp.kind !== 'wallpaper' || !inventory.get(wp.id)) throw fail('bad wallpaper');
  if (!fl || fl.kind !== 'flooring' || !inventory.get(fl.id)) throw fail('bad flooring');
  const used = new Map();
  const floorGrid = new Set(), wallGrid = new Set();
  const items = [];
  let hasTable = false;
  for (const p of room.items) {
    const it = ITEM_BY_ID[p?.id];
    if (!it || !['floor', 'rug', 'wall'].includes(it.kind)) throw fail('bad item');
    if (!Number.isInteger(p.x) || !Number.isInteger(p.y)) throw fail('bad position');
    used.set(it.id, (used.get(it.id) || 0) + 1);
    if (used.get(it.id) > (inventory.get(it.id) || 0)) throw fail(`not enough ${it.name}`);
    const isWall = it.kind === 'wall';
    const W = ROOM.W, H = isWall ? ROOM.WALL_H : ROOM.H;
    if (p.x < 0 || p.y < 0 || p.x + it.w > W || p.y + it.h > H) throw fail(`${it.name} out of bounds`);
    if (it.kind !== 'rug') {
      const grid = isWall ? wallGrid : floorGrid;
      for (let dx = 0; dx < it.w; dx++) for (let dy = 0; dy < it.h; dy++) {
        const k = `${p.x + dx},${p.y + dy}`;
        if (grid.has(k)) throw fail(`${it.name} overlaps something`);
        grid.add(k);
      }
    }
    if (it.id === 'table_tarot') hasTable = true;
    items.push({ id: it.id, x: p.x, y: p.y, flip: !!p.flip, ...(isWall ? { wall: true } : {}) });
  }
  if (!hasTable) throw fail('your reading table must stay in the room');
  for (const [dx, dy] of DOOR_TILES) if (floorGrid.has(`${dx},${dy}`)) throw fail('keep the doorway clear');
  return { wallpaper: wp.id, flooring: fl.id, items };
}

/** Validate a reading submission. Returns cleaned reading or throws. */
/** Trim, drop control characters (keeping newlines/tabs), and cut to max characters without splitting emoji. */
export function cleanText(v, max) {
  if (typeof v !== 'string') return '';
  const s = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  const chars = Array.from(s);
  return (chars.length > max ? chars.slice(0, max).join('') : s).trim();
}

export function validateReading(r) {
  if (!r || typeof r !== 'object') throw fail('bad reading');
  const str = cleanText;
  const spread = SPREAD_BY_ID[r.spread];
  if (!spread) throw fail('pick a spread');
  if (!Array.isArray(r.cards) || r.cards.length < 1 || r.cards.length > 12) throw fail('bad cards');
  if (!spread.custom && r.cards.length !== spread.positions.length) throw fail('fill every position');
  const seen = new Set();
  const cards = r.cards.map((c, i) => {
    if (!CARD_BY_ID[c?.card]) throw fail(`choose a card for position ${i + 1}`);
    if (seen.has(c.card)) throw fail(`${CARD_BY_ID[c.card].name} appears twice`);
    seen.add(c.card);
    return {
      card: c.card, reversed: !!c.reversed, note: str(c.note, 1000),
      label: spread.custom ? (str(c.label, 40) || `Card ${i + 1}`) : spread.positions[i].label,
    };
  });
  const title = str(r.title, 80);
  if (!title) throw fail('give your reading a title');
  return {
    title, question: str(r.question, 300), spread: spread.id, cards,
    interpretation: str(r.interpretation, 6000), mood: str(r.mood, 20) || null,
    deck: r.deck == null || r.deck === '' ? null : typeof r.deck === 'string' ? (str(r.deck, 40) || null) : (() => { throw fail('deck must be text'); })(),
  };
}

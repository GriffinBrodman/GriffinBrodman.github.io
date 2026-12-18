// Static-web demo backend: the real server/store.js rules running in the page on sql.js, saved to
// IndexedDB. Same method surface as client/api.js, which the demo build replaces with this file.
import { setInitialBytes } from './demo/sqlite.js';
import { Store, GameError } from './server/store.js';
import { seedCoven } from './tools/seed-lib.js';

const DB_NAME = 'coven-demo', KEY = 'world', SID = 'coven.demo.sid';

function idb(mode, fn) {
  return new Promise((res, rej) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('kv');
    open.onerror = () => rej(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('kv', mode), r = fn(tx.objectStore('kv'));
      tx.oncomplete = () => { open.result.close(); res(r?.result); };
      tx.onerror = () => { open.result.close(); rej(tx.error); };
    };
  });
}
async function loadBytes() { try { return await idb('readonly', s => s.get(KEY)); } catch { return null; } }

const saved = await loadBytes();
let store;
if (saved) {
  setInitialBytes(saved);
  store = new Store('demo');
}
if (!store || !store.players().length) {
  store = seedCoven(now => new Store('demo', { now }), { count: 4 }).store;
  store.now = () => Date.now();
}

let saveTimer = null;
const saveNow = () => { clearTimeout(saveTimer); saveTimer = null; return idb('readwrite', s => s.put(store.db.export(), KEY)).catch(e => console.warn('demo save failed', e)); };
function persist(flush) {
  if (flush) return saveNow();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 250);
}
// the page often reloads right after a write (login, logout): flush pending saves when it is hidden
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && saveTimer) saveNow(); });
addEventListener('pagehide', () => { if (saveTimer) saveNow(); });

/** Wipe this browser's demo world and start over. */
export async function resetDemo() {
  clearTimeout(saveTimer); saveTimer = null;
  localStorage.removeItem(SID);
  await new Promise(r => { const d = indexedDB.deleteDatabase(DB_NAME); d.onsuccess = d.onerror = d.onblocked = r; });
  location.reload();
}

const pid = () => store.session(localStorage.getItem(SID));
const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));

// fn(pid) runs one "request"; write requests save the world afterwards
function call(fn, { auth = true, write = false, flush = false, name = '' } = {}) {
  return new Promise(resolve => setTimeout(resolve, 0)).then(async () => {
    try {
      const p = pid();
      if (auth && !p) throw new GameError('please log in', 401);
      const out = clone(fn(p));
      if (write) await persist(flush);
      return out;
    } catch (e) {
      const status = e instanceof GameError ? e.status : e.validation ? 400 : 500;
      if (status === 500) console.error('demo backend', name, e);
      if (status === 401 && name !== 'me' && name !== 'login') { location.reload(); }
      const err = new Error(status === 500 ? 'something went wrong' : e.message); err.status = status;
      throw err;
    }
  });
}
const r = (name, fn, o = {}) => (...a) => call(p => fn(p, ...a), { ...o, name });
const w = (name, fn, o = {}) => r(name, fn, { ...o, write: true });

function checkPhoto(dataUrl) {
  if (!dataUrl) return null;
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl)) throw new GameError('photo must be JPEG, PNG or WebP');
  if (dataUrl.length > 8e6) throw new GameError('photo too large');
  return dataUrl;
}

export const api = {
  // Demo login: an existing witch's name visits as them; a new name joins as the fifth witch.
  login: w('login', (_, name, password) => {
    name = String(name || '').trim();
    let id = store.playerByName(name);
    if (!id) id = store.addPlayer(name, password && password.length >= 4 ? password : 'demo-pass');
    const token = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
    store.q('INSERT INTO sessions VALUES (?,?,?)').run(token, id, store.now());
    localStorage.setItem(SID, token);
    return { ok: true };
  }, { auth: false, flush: true }),
  logout: w('logout', () => { store.logout(localStorage.getItem(SID)); localStorage.removeItem(SID); return { ok: true }; }, { flush: true }),
  me: w('me', p => { store.touch(p); return store.me(p); }),
  world: r('world', () => ({ players: store.players(), now: Date.now() })),
  notes: w('notes', p => store.takeNotes(p)),
  saveAvatar: w('saveAvatar', (p, av) => store.saveAvatar(p, av)),
  saveRoom: w('saveRoom', (p, room) => store.saveRoom(p, room)),
  setLocation: w('setLocation', (p, location, pos) => { store.setLocation(p, location, pos); return { ok: true }; }),
  setStatus: w('setStatus', (p, status) => { store.setStatus(p, status); return { ok: true }; }),
  buy: w('buy', (p, item) => store.buy(p, item)),
  readings: r('readings', (_, f = {}) => store.readings({
    player: f.player ? Number(f.player) : null, before: f.before ? Number(f.before) : null, limit: Number(f.limit || 20),
    card: f.card || null, q: f.q || null, spread: f.spread || null, mood: f.mood || null, deck: f.deck || null, days: f.days || null,
  })),
  journal: r('journal', (_, id) => { if (!/^\d{1,9}$/.test(String(id))) throw new GameError('no such player', 404); return store.journal(Number(id)); }),
  nudges: r('nudges', p => store.nudges(p)),
  weekly: r('weekly', (_, week) => store.weekly(week || null)),
  drawWeekly: w('drawWeekly', p => store.drawWeekly(p)),
  weeklyNote: w('weeklyNote', (p, note) => store.weeklyNote(p, note)),
  skipNudge: w('skipNudge', (p, id) => store.skipNudge(p, Number(id))),
  reading: r('reading', (_, id) => store.reading(Number(id))),
  postReading: w('postReading', (p, b) => store.postReading(p, b, checkPhoto(b.photo))),
  deleteReading: w('deleteReading', (p, id) => { store.deleteReading(p, Number(id)); return { ok: true }; }),
  comment: w('comment', (p, id, body) => store.comment(p, Number(id), body)),
  editReading: w('editReading', (p, id, data) => store.editReading(p, Number(id), data)),
  cardHistory: r('cardHistory', (_, card, player) => store.cardHistory(card, player ? Number(player) : null)),
  drawDaily: w('drawDaily', p => store.drawDaily(p)),
  dailyNote: w('dailyNote', (p, note) => store.dailyNote(p, note)),
  dailyHistory: r('dailyHistory', p => store.dailyHistory(p)),
  events: r('events', (_, since) => store.events(Number(since || 0))),
};

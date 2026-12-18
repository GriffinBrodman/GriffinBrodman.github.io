// Seed a Store with demo witches, readings, comments, purchases and decorated rooms.
// Used by tools/seed.js (dev database) and by the static web demo (count 4 leaves a seat for the visitor).
import { CARDS } from '../shared/tarot.js';
import { DEFAULT_ROOM } from '../shared/economy.js';

/** Builds a Store via makeStore(now) and fills it. Returns { store, ids, readings } or null if it already has players. */
export function seedCoven(makeStore, { count = 5 } = {}) {
let t = Date.now() - 12 * 86400e3;
const s = makeStore(() => t);
if (s.players().length) return null;
const people = [
  { name: 'Ally', pet: 'cat_black', av: { skin: 1, hair: 'long', hairColor: 0, eyes: 'lashes', eyeColor: 4, hat: 'hat_witch', top: 'top_sweater', bottom: 'bottom_skirt', outfit: null, shoes: 'shoes_boots', acc: null, cloak: null }, status: 'the Moon keeps showing up…' },
  { name: 'Bea', pet: 'frog_moss', av: { skin: 4, hair: 'curly', hairColor: 7, eyes: 'bright', eyeColor: 2, hat: null, top: 'top_tunic', bottom: 'bottom_trousers', outfit: null, shoes: 'shoes_slippers', acc: null, cloak: null }, status: 'tea first, then tarot' },
  { name: 'Cass', pet: null, av: { skin: 0, hair: 'bun', hairColor: 4, eyes: 'round', eyeColor: 1, hat: null, top: 'top_tunic', bottom: 'bottom_skirt', outfit: null, shoes: 'shoes_boots', acc: null, cloak: null }, status: '' },
  { name: 'Dev', pet: null, av: { skin: 5, hair: 'pixie', hairColor: 3, eyes: 'sleepy', eyeColor: 0, hat: null, top: 'top_sweater', bottom: 'bottom_trousers', outfit: null, shoes: 'shoes_boots', acc: null, cloak: null }, status: 'pulling a card a day in December' },
  { name: 'Elle', pet: null, av: { skin: 3, hair: 'braids', hairColor: 1, eyes: 'bright', eyeColor: 5, hat: 'hat_witch', top: 'top_tunic', bottom: 'bottom_skirt', outfit: null, shoes: 'shoes_slippers', acc: null, cloak: null }, status: '' },
];
const ids = people.slice(0, count).map((p, i) => s.addPlayer(p.name, 'test', { admin: i === 0 }));
people.slice(0, count).forEach((p, i) => { s.saveAvatar(ids[i], p.av); if (p.pet) s.setPet(ids[i], p.pet); s.setStatus(ids[i], p.status); });

const titles = ['Morning check-in', 'New moon intentions', 'Should I take the job?', 'Weekend energy', 'What am I not seeing?', 'Full moon release', 'Creative block', 'Love life, honestly', 'A card for the week', 'Shadow work night', 'Solstice spread', 'Birthday reading'];
const notes = ['This one made me laugh out loud.', 'Feels very on the nose.', 'I keep pulling this card lately.', 'Reminds me to slow down.', '', 'Hm, this one needs time to sit with.'];
const interp = 'The cards feel like they are telling me to trust the slow process. Lots of water energy, so I think emotions are leading this week. I want to come back to this in a few days and see how it played out.';
const comments = ['Oh the Star at the end is so hopeful!! Love this for you', 'That reversed card in the middle is a whole conversation, want to talk about it over tea?', 'Okay this is eerily similar to what I pulled yesterday', 'The way the suits flow here is beautiful, nice reading', 'ugh the Tower again. sending you good vibes', 'This made me want to do a reading tonight'];
let R = 7; const rnd = () => (R = (R * 16807) % 2147483647) / 2147483647;
const deal = n => { const d = [...CARDS]; const out = []; while (out.length < n) out.push(d.splice(rnd() * d.length | 0, 1)[0].id); return out; };
const spreads = [['ppf', 3], ['single', 1], ['sao', 3], ['mbs', 3], ['celtic', 10], ['horseshoe', 7]];
const readingIds = [];
for (let day = 0; day < 12; day++) {
  t = Date.now() - (12 - day) * 86400e3 + 8 * 3600e3;
  ids.forEach((pid, i) => { if (day < 11 && rnd() < 0.8 - i * 0.12) s.drawDaily(pid); });
  t += 3600e3;
  ids.forEach((pid, i) => {
    if (rnd() < 0.45 + (i === 0 ? 0.3 : 0)) {
      const [sp, n] = spreads[rnd() * spreads.length | 0];
      const r = s.postReading(pid, { title: titles[rnd() * titles.length | 0], question: rnd() < 0.6 ? 'What do I need to know right now?' : '', spread: sp,
        cards: deal(n).map(c => ({ card: c, reversed: rnd() < 0.25, note: notes[rnd() * notes.length | 0] })), interpretation: rnd() < 0.7 ? interp : '', mood: ['hopeful', 'curious', 'peaceful', 'unsettled'][rnd() * 4 | 0], deck: rnd() < 0.6 ? ['Rider–Waite', 'Wild Unknown', 'Modern Witch'][(pid + (rnd() < 0.2 ? 1 : 0)) % 3] : null });
      readingIds.push([r.id, pid]);
      t += 3600e3;
    }
  });
  for (const [rid, owner] of readingIds.slice(-4)) ids.forEach(pid => { if (pid !== owner && rnd() < 0.3) { s.comment(pid, rid, comments[rnd() * comments.length | 0]); t += 600e3; } });
}
// rooms
const gift = (pid, n) => s.ledger(pid, n, 'gift');
ids.forEach(pid => gift(pid, 400));
const buys = [['bookshelf', 'armchair', 'plant_monstera', 'wp_stars', 'fl_checker', 'candles_cluster', 'shelf_wall', 'painting_moth', 'outfit_robe', 'cloak_plum'],
  ['cauldron', 'plant_monstera', 'plant_hanging', 'wp_ivy', 'fl_moss', 'stool', 'herbs_drying', 'acc_glasses'],
  ['bed_canopy', 'dresser', 'mirror_stand', 'wp_stripes', 'rug_long', 'clock_wall', 'outfit_dress'],
  ['desk_writing', 'crystal_ball', 'side_table', 'fl_stone', 'hat_beret', 'acc_scarf'], ['cat_bed', 'plant_monstera', 'hat_flowers']];
ids.forEach((pid, i) => buys[i].forEach(b => s.buy(pid, b)));
const roomA = { wallpaper: 'wp_stars', flooring: 'fl_checker', items: [
  { id: 'bed_simple', x: 1, y: 0 }, { id: 'table_tarot', x: 7, y: 3 }, { id: 'chair_wood', x: 6, y: 3 }, { id: 'rug_round', x: 6, y: 5 },
  { id: 'bookshelf', x: 4, y: 0 }, { id: 'armchair', x: 11, y: 2 }, { id: 'plant_monstera', x: 13, y: 0 }, { id: 'candles_cluster', x: 10, y: 0 }, { id: 'lamp_candle', x: 12, y: 5 },
  { id: 'window_round', x: 6, y: 0, wall: true }, { id: 'shelf_wall', x: 9, y: 1, wall: true }, { id: 'painting_moth', x: 3, y: 1, wall: true }, { id: 'plant_fern', x: 0, y: 7 } ] };
s.saveRoom(ids[0], roomA);
s.saveRoom(ids[1], { wallpaper: 'wp_ivy', flooring: 'fl_moss', items: [
  { id: 'bed_simple', x: 11, y: 0 }, { id: 'table_tarot', x: 5, y: 3 }, { id: 'stool', x: 4, y: 4 }, { id: 'cauldron', x: 2, y: 1 }, { id: 'plant_monstera', x: 0, y: 0 },
  { id: 'plant_fern', x: 9, y: 0 }, { id: 'rug_round', x: 8, y: 5 }, { id: 'lamp_candle', x: 13, y: 5 }, { id: 'window_round', x: 6, y: 0, wall: true },
  { id: 'plant_hanging', x: 3, y: 0, wall: true }, { id: 'herbs_drying', x: 9, y: 1, wall: true } ] });
s.saveRoom(ids[2], { ...DEFAULT_ROOM, wallpaper: 'wp_stripes', items: [...DEFAULT_ROOM.items.filter(i => i.id !== 'bed_simple'), { id: 'bed_canopy', x: 1, y: 0 }, { id: 'dresser', x: 9, y: 0 }, { id: 'mirror_stand', x: 12, y: 2 }, { id: 'rug_long', x: 8, y: 6 }, { id: 'clock_wall', x: 10, y: 1, wall: true }] });
// this week's Coven Spread: three of five have drawn
t = Date.now() - 5 * 3600e3;
for (const pid of ids.slice(1, 4)) { s.drawWeekly(pid); t += 600e3; }
s.q('UPDATE weekly_draws SET note=? WHERE player_id=?').run('feels like a soft week', ids[1]);
const locs = ['room:' + ids[0], 'library', 'courtyard', 'tearoom', 'observatory'];
t = Date.now() - 3 * 3600e3;
ids.forEach((pid, i) => s.setLocation(pid, locs[i], null));
s.saveAvatar(ids[0], { ...people[0].av, outfit: 'outfit_robe', top: null, bottom: null, cloak: 'cloak_plum' });
return { store: s, ids, readings: readingIds.length };
}

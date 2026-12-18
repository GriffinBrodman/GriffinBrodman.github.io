// Furniture, rugs, wall decor, wallpaper and flooring art. Every catalog decor id (plus world-only ids)
// maps to { w, h, draw(p, t) } in pixels. Floor items: sprite bottom = footprint bottom; it.h*16 deep,
// art may rise above. `t` is an animation tick (0..3) for things that flicker.
import { shade, OUTLINE, Pix, sprite, rng } from '../engine/gfx.js';
import { ITEM_BY_ID } from '../shared/catalog.js';

const T = 16;
const OAK = '#a0704a', DARK = '#6a4330', BRASS = '#d6a443', CREAM = '#efe3c8', PLUM = '#6b3d63', SAGE = '#7d9a63';
const LEAF = '#5f9a4a', LEAF_D = '#3f6e3a', POT = '#c0683f', FLAME = '#ffd56b', FLAME2 = '#ff9a3c';

function wood(p, x, y, w, h, c = OAK) {
  p.rect(x, y, w, h, c);
  for (let j = 2; j < h - 1; j += 3) p.hline(x + 1, y + j, w - 2, shade(c, -0.1));
  p.hline(x, y, w, shade(c, 0.25));
  p.frame(x, y, w, h, OUTLINE);
}
function candle(p, x, y, t, c = CREAM) {
  p.rect(x, y, 2, 4, c); p.vline(x + 1, y, 4, shade(c, -0.2));
  p.px(x, y - 1, t % 2 ? FLAME : FLAME2); p.px(x, y - 2, FLAME); p.px(x + (t % 3 === 0 ? 1 : 0), y - 3, '#fff3c0');
}
function leaves(p, cx, cy, r, seed, c = LEAF) {
  const R = rng(seed);
  for (let i = 0; i < r * 6; i++) {
    const a = R() * Math.PI * 2, d = R() * r;
    const x = Math.round(cx + Math.cos(a) * d * 1.2), y = Math.round(cy + Math.sin(a) * d * 0.9);
    p.px(x, y, R() < 0.3 ? shade(c, 0.25) : R() < 0.5 ? shade(c, -0.2) : c);
    p.px(x + 1, y, c);
  }
}
function pot(p, x, y, w = 8, c = POT) {
  p.rect(x, y, w, 6, c); p.hline(x - 1, y, w + 2, shade(c, 0.2)); p.hline(x - 1, y + 1, w + 2, c);
  p.vline(x + w - 1, y + 2, 4, shade(c, -0.25)); p.frame(x, y + 1, w, 5, OUTLINE);
}
function rugBase(p, w, h, c, edge, round = false) {
  if (round) { p.ellipse(w / 2 - 0.5 | 0, h / 2 - 0.5 | 0, w / 2 - 1, h / 2 - 1, edge); p.ellipse(w / 2 - 0.5 | 0, h / 2 - 0.5 | 0, w / 2 - 3, h / 2 - 3, c); return; }
  p.rect(1, 1, w - 2, h - 2, edge); p.rect(3, 3, w - 6, h - 6, c);
  for (let x = 2; x < w - 2; x += 2) { p.px(x, 0, edge); p.px(x, h - 1, edge); }
}
function star(p, cx, cy, c, big = false) {
  p.px(cx, cy, c); p.px(cx - 1, cy, c); p.px(cx + 1, cy, c); p.px(cx, cy - 1, c); p.px(cx, cy + 1, c);
  if (big) { p.px(cx, cy - 2, c); p.px(cx, cy + 2, c); p.px(cx - 2, cy, c); p.px(cx + 2, cy, c); }
}

export const ART = {
  // ---------------- floor
  bed_simple: { w: 32, h: 52, draw(p) {
    wood(p, 0, 0, 32, 14, OAK); p.rect(3, 3, 26, 6, shade(OAK, -0.15));
    p.rect(1, 12, 30, 38, '#f3ecdf'); p.frame(1, 12, 30, 38, OUTLINE);
    p.rect(5, 14, 22, 8, '#ffffff'); p.frame(5, 14, 22, 8, OUTLINE); p.hline(6, 20, 20, '#e2dccf');
    p.rect(2, 25, 28, 24, '#7a8ec7'); p.hline(2, 25, 28, '#a9b8e3'); p.hline(2, 26, 28, '#a9b8e3');
    for (let y = 29; y < 48; y += 4) for (let x = 4; x < 30; x += 4) p.px(x + (y % 8 ? 2 : 0), y, '#5f72ad');
    p.hline(1, 49, 30, OUTLINE); p.rect(1, 50, 3, 2, DARK); p.rect(28, 50, 3, 2, DARK);
  } },
  bed_canopy: { w: 32, h: 64, draw(p) {
    p.rect(1, 0, 30, 6, PLUM); p.hline(1, 5, 30, shade(PLUM, -0.3)); for (let x = 2; x < 30; x += 4) p.px(x, 6, BRASS); p.frame(1, 0, 30, 6, OUTLINE);
    p.rect(0, 0, 2, 62, DARK); p.rect(30, 0, 2, 62, DARK);
    p.rect(2, 6, 4, 20, shade(PLUM, 0.1)); p.rect(26, 6, 4, 20, shade(PLUM, 0.1)); p.vline(5, 6, 20, shade(PLUM, -0.2));
    wood(p, 2, 14, 28, 10, DARK);
    p.rect(2, 22, 28, 40, '#f3ecdf'); p.frame(2, 22, 28, 40, OUTLINE);
    p.rect(5, 24, 10, 7, '#fff'); p.rect(17, 24, 10, 7, '#fff'); p.frame(5, 24, 10, 7, OUTLINE); p.frame(17, 24, 10, 7, OUTLINE);
    p.rect(3, 34, 26, 26, '#8d4f86'); p.hline(3, 34, 26, '#b876ad'); p.hline(3, 35, 26, '#b876ad');
    for (let y = 39; y < 58; y += 5) for (let x = 6; x < 28; x += 6) star(p, x + (y % 10 ? 3 : 0), y, '#e9c46a');
    p.hline(2, 61, 28, OUTLINE);
  } },
  table_tarot: { w: 32, h: 36, draw(p, t) {
    p.ellipse(15, 14, 15, 9, OUTLINE); p.ellipse(15, 14, 14, 8, '#4a2f5c'); p.ellipse(15, 13, 13, 7, '#5e3c73');
    for (let i = 0; i < 28; i += 3) p.px(2 + i, 21 + (i % 2), BRASS);
    p.rect(3, 19, 26, 10, '#4a2f5c'); p.hline(3, 28, 26, OUTLINE); p.vline(2, 17, 12, OUTLINE); p.vline(29, 17, 12, OUTLINE);
    for (let x = 4; x < 28; x += 3) p.vline(x, 26, 3, '#3a2349');
    p.rect(6, 29, 3, 6, DARK); p.rect(23, 29, 3, 6, DARK);
    // three cards
    for (const [cx, rev] of [[8, 0], [14, 1], [20, 0]]) { p.rect(cx, 9, 5, 7, CREAM); p.frame(cx, 9, 5, 7, OUTLINE); p.px(cx + 2, rev ? 13 : 11, '#b4536a'); }
    candle(p, 26, 7, t);
  } },
  chair_wood: { w: 16, h: 26, draw(p) {
    wood(p, 3, 0, 10, 12, OAK); p.rect(5, 2, 6, 6, shade(OAK, -0.2));
    wood(p, 2, 12, 12, 5, OAK); p.rect(3, 17, 2, 8, DARK); p.rect(11, 17, 2, 8, DARK);
  } },
  armchair: { w: 16, h: 26, draw(p) {
    const c = '#8d3f55';
    p.rbox(1, 0, 14, 14, c); p.hline(3, 2, 10, shade(c, 0.3)); for (const [x, y] of [[5, 5], [10, 5], [7, 9]]) p.px(x, y, shade(c, -0.3));
    p.rbox(0, 9, 4, 12, shade(c, -0.1)); p.rbox(12, 9, 4, 12, shade(c, -0.1));
    p.rect(3, 13, 10, 7, shade(c, 0.12)); p.hline(3, 13, 10, shade(c, 0.35)); p.frame(3, 13, 10, 7, OUTLINE);
    p.rect(2, 21, 2, 4, DARK); p.rect(12, 21, 2, 4, DARK);
  } },
  stool: { w: 16, h: 18, draw(p) {
    p.ellipse(7, 5, 7, 4, OUTLINE); p.ellipse(7, 5, 6, 3, '#c9423f'); for (const [x, y] of [[4, 4], [9, 3], [7, 6], [11, 6]]) p.px(x, y, '#fff');
    p.rect(5, 8, 5, 9, CREAM); p.vline(9, 8, 9, shade(CREAM, -0.25)); p.frame(5, 8, 5, 9, OUTLINE);
  } },
  lamp_candle: { w: 16, h: 30, draw(p, t) {
    p.rect(7, 8, 2, 18, BRASS); p.vline(8, 8, 18, shade(BRASS, -0.3)); p.ellipse(7, 27, 4, 2, BRASS); p.ellipse(7, 27, 5, 2, OUTLINE); p.ellipse(7, 27, 4, 1, BRASS);
    p.rect(4, 7, 8, 2, BRASS); p.frame(4, 7, 8, 2, OUTLINE); candle(p, 7, 3, t);
  } },
  candles_cluster: { w: 16, h: 16, draw(p, t) {
    p.ellipse(7, 13, 6, 2, '#6e5a7a'); candle(p, 3, 7, t); candle(p, 7, 4, t + 1); candle(p, 11, 8, t + 2);
    p.rect(3, 11, 2, 2, CREAM); p.rect(7, 8, 2, 5, CREAM); p.vline(8, 4, 9, shade(CREAM, -0.2));
  } },
  plant_fern: { w: 16, h: 26, draw(p) {
    for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.1 + i * 0.13); for (let r = 0; r < 9; r++) p.px(7 + Math.cos(a) * r * 1.1, 13 + Math.sin(a) * r, r % 2 ? LEAF : LEAF_D); }
    leaves(p, 7, 9, 5, 3); pot(p, 3, 17, 9); p.rect(4, 22, 8, 3, shade(POT, -0.1));
  } },
  plant_monstera: { w: 16, h: 32, draw(p) {
    for (const [cx, cy, r] of [[5, 8, 4], [11, 6, 4], [8, 13, 5], [3, 15, 3], [13, 14, 3]]) { p.ellipse(cx, cy, r, r - 1, LEAF_D); p.ellipse(cx, cy - 1, r - 1, r - 2, LEAF); p.px(cx, cy, LEAF_D); p.px(cx + 1, cy - 1, LEAF_D); }
    p.vline(8, 16, 7, LEAF_D); pot(p, 3, 23, 10, '#e0d5c0'); p.rect(4, 28, 9, 3, '#cfc2a8');
  } },
  bookshelf: { w: 32, h: 40, draw(p) {
    wood(p, 0, 0, 32, 38, DARK); p.rect(2, 2, 28, 34, shade(DARK, -0.35));
    const R = rng(7), cols = ['#b4536a', '#4f7fd0', '#e8c36a', '#5f9a4a', '#ad86dc', '#d8704d', CREAM];
    for (const sy of [3, 13, 23]) {
      let x = 3;
      while (x < 28) { const w = 2 + (R() * 2 | 0), h = 7 + (R() * 3 | 0), c = cols[R() * cols.length | 0]; p.rect(x, sy + 10 - h, w, h, c); p.vline(x + w - 1, sy + 10 - h, h, shade(c, -0.25)); p.px(x, sy + 11 - h, shade(c, 0.35)); x += w + (R() < 0.2 ? 2 : 0); }
      p.hline(2, sy + 10, 28, OAK);
    }
    p.rect(1, 38, 3, 2, OUTLINE); p.rect(28, 38, 3, 2, OUTLINE);
  } },
  desk_writing: { w: 32, h: 28, draw(p, t) {
    wood(p, 0, 6, 32, 8, OAK); p.rect(1, 14, 30, 10, shade(OAK, -0.15)); p.frame(0, 14, 32, 11, OUTLINE);
    p.rect(3, 16, 11, 3, shade(OAK, 0.1)); p.frame(3, 16, 11, 3, OUTLINE); p.px(8, 17, BRASS);
    p.rect(18, 16, 11, 3, shade(OAK, 0.1)); p.frame(18, 16, 11, 3, OUTLINE); p.px(23, 17, BRASS);
    p.rect(1, 25, 3, 3, DARK); p.rect(28, 25, 3, 3, DARK);
    p.rect(9, 4, 9, 5, CREAM); p.frame(9, 4, 9, 5, OUTLINE); p.hline(11, 6, 5, '#9a8f7a');
    p.line(20, 1, 23, 7, '#fff'); p.px(19, 0, '#ddd'); p.rect(24, 5, 3, 3, '#2e2433');
    candle(p, 3, 2, t);
  } },
  cauldron: { w: 16, h: 22, draw(p, t) {
    p.ellipse(7, 13, 7, 6, OUTLINE); p.ellipse(7, 13, 6, 5, '#3a3448'); p.ellipse(6, 12, 4, 3, '#4c455e');
    p.ellipse(7, 8, 6, 2, OUTLINE); p.ellipse(7, 8, 5, 1, '#5fe08a'); p.px(4 + t, 8, '#c4ffd2');
    p.circle(4 + (t % 2), 4 - (t % 3), 1, '#9cf5b5'); p.px(10, 2 + (t % 2), '#9cf5b5');
    p.rect(3, 18, 2, 3, OUTLINE); p.rect(10, 18, 2, 3, OUTLINE);
    p.hline(1, 20, 14, FLAME2); p.px(5, 19, FLAME); p.px(9 + (t % 2), 19, FLAME);
  } },
  crystal_ball: { w: 16, h: 22, draw(p, t) {
    p.rect(3, 15, 10, 5, BRASS); p.hline(3, 15, 10, shade(BRASS, 0.3)); p.frame(3, 15, 10, 5, OUTLINE); p.rect(5, 20, 6, 2, DARK);
    p.circle(7, 8, 6, OUTLINE); p.circle(7, 8, 5, '#8f7ad9'); p.circle(6, 7, 3, '#b8a7f2'); p.px(5, 5, '#fff'); p.px(4, 6, '#fff');
    p.px(8 + (t % 2), 9, '#e9e2ff'); p.px(9, 10 - (t % 2), '#e9e2ff');
  } },
  cat_bed: { w: 16, h: 12, draw(p) { p.ellipse(7, 6, 7, 5, OUTLINE); p.ellipse(7, 6, 6, 4, '#c56d8a'); p.ellipse(7, 7, 4, 2, '#f2b7c9'); p.hline(3, 3, 9, shade('#c56d8a', 0.3)); } },
  dresser: { w: 32, h: 30, draw(p) {
    wood(p, 0, 2, 32, 26, '#7a5aa0'); for (const y of [7, 14, 21]) { p.hline(2, y, 28, OUTLINE); p.px(10, y + 3, BRASS); p.px(21, y + 3, BRASS); }
    p.rect(2, 28, 3, 2, DARK); p.rect(27, 28, 3, 2, DARK); p.rect(4, 0, 6, 3, '#e8c36a'); p.frame(4, 0, 6, 3, OUTLINE); p.circle(24, 0, 2, '#5f9a4a');
  } },
  mirror_stand: { w: 16, h: 34, draw(p) {
    p.ellipse(7, 12, 6, 11, BRASS); p.ellipse(7, 12, 6, 11, OUTLINE); p.ellipse(7, 12, 5, 10, BRASS); p.ellipse(7, 12, 4, 9, '#b9d4e8');
    p.line(5, 6, 8, 3, '#ffffff'); p.line(5, 9, 9, 5, '#e6f2fa'); p.rect(6, 23, 3, 8, DARK); p.rect(3, 31, 10, 2, DARK); p.frame(3, 31, 10, 2, OUTLINE);
  } },
  side_table: { w: 16, h: 18, draw(p) {
    p.ellipse(7, 5, 7, 3, OUTLINE); p.ellipse(7, 5, 6, 2, OAK); p.hline(3, 4, 8, shade(OAK, 0.3)); p.rect(6, 8, 3, 8, DARK); p.rect(3, 15, 9, 2, DARK);
    p.rect(5, 1, 4, 4, '#9ad0e0'); p.frame(5, 1, 4, 4, OUTLINE);
  } },
  deck_box: { w: 16, h: 14, draw(p) {
    p.rect(2, 4, 12, 8, '#3b2f55'); p.hline(2, 4, 12, '#5a4b80'); p.frame(2, 4, 12, 8, OUTLINE);
    star(p, 8, 8, BRASS); p.rect(4, 2, 7, 3, CREAM); p.frame(4, 2, 7, 3, OUTLINE);
  } },
  incense: { w: 16, h: 24, draw(p, t) {
    p.rect(4, 18, 8, 4, BRASS); p.frame(4, 18, 8, 4, OUTLINE); p.vline(8, 9, 9, '#5b3c2c'); p.px(8, 8, FLAME2);
    for (let i = 0; i < 6; i++) p.px(8 + Math.round(Math.sin((i + t) * 0.9) * 2), 7 - i, '#d6d0e0' + (i > 3 ? '99' : 'cc'));
  } },
  altar: { w: 32, h: 26, draw(p, t) {
    wood(p, 0, 8, 32, 14, DARK); p.rect(2, 12, 28, 8, '#5e3c73'); for (let x = 4; x < 28; x += 4) p.px(x, 19, BRASS);
    p.rect(1, 22, 3, 3, OUTLINE); p.rect(28, 22, 3, 3, OUTLINE);
    candle(p, 4, 4, t); candle(p, 26, 4, t + 1); p.circle(16, 4, 3, '#c08bff'); p.px(15, 3, '#fff'); p.rect(10, 5, 2, 3, '#5f9a4a'); p.px(20, 6, '#e07ba1'); p.px(21, 5, '#e07ba1');
  } },
  crystal_cluster: { w: 16, h: 20, draw(p) {
    const c = '#9c6be0';
    for (const [x, h, w] of [[3, 9, 3], [6, 14, 4], [10, 10, 3], [12, 6, 2]]) { p.rect(x, 18 - h, w, h, c); p.vline(x, 18 - h, h, shade(c, 0.35)); p.px(x + (w >> 1), 17 - h, shade(c, 0.4)); p.vline(x + w - 1, 18 - h, h, shade(c, -0.25)); }
    p.ellipse(8, 18, 7, 2, '#5b4c6e'); p.outline();
  } },
  orrery: { w: 16, h: 26, draw(p, t) {
    p.rect(6, 18, 4, 6, BRASS); p.rect(3, 23, 10, 2, DARK); p.ring(8, 10, 6, BRASS); p.ring(8, 10, 3, shade(BRASS, -0.2));
    p.circle(8, 10, 2, '#ffcf6e'); const a = t * Math.PI / 2; p.circle(8 + Math.round(Math.cos(a) * 6), 10 + Math.round(Math.sin(a) * 3), 1, '#4f7fd0'); p.px(8 + Math.round(Math.cos(-a) * 3), 10 + Math.round(Math.sin(-a) * 3), '#d8704d');
  } },
  throne_moon: { w: 32, h: 48, draw(p) {
    const c = '#2e3271';
    p.ellipse(15, 10, 13, 11, OUTLINE); p.ellipse(15, 10, 12, 10, c); p.ellipse(19, 8, 9, 9, shade(c, 0.1)); p.ellipse(22, 7, 8, 8, c);
    p.ellipse(10, 10, 6, 7, '#efe3c8'); p.ellipse(13, 9, 5, 7, c);
    wood(p, 2, 16, 28, 20, c); p.rect(5, 20, 22, 10, '#4a5ac0'); p.hline(5, 20, 22, '#6f7fe0'); for (let x = 7; x < 26; x += 5) star(p, x, 25, BRASS);
    p.rect(1, 26, 5, 14, shade(c, 0.1)); p.rect(26, 26, 5, 14, shade(c, 0.1)); p.frame(1, 26, 5, 14, OUTLINE); p.frame(26, 26, 5, 14, OUTLINE);
    p.rect(3, 40, 3, 6, BRASS); p.rect(26, 40, 3, 6, BRASS); p.rect(6, 34, 20, 8, '#4a5ac0'); p.frame(6, 34, 20, 8, OUTLINE);
  } },
  portal_mirror: { w: 32, h: 46, draw(p, t) {
    p.ellipse(15, 20, 14, 19, OUTLINE); p.ellipse(15, 20, 13, 18, BRASS); p.ellipse(15, 20, 11, 16, '#1a2350');
    for (let i = 0; i < 4; i++) p.ring(15, 20, 3 + ((i * 3 + t) % 11), i % 2 ? '#6ee7ff' : '#3a7fd0');
    p.circle(15, 20, 2, '#e8fbff'); p.rect(3, 38, 26, 6, DARK); p.frame(3, 38, 26, 6, OUTLINE); star(p, 15, 2, BRASS, true);
  } },
  lamp_moon: { w: 16, h: 24, draw(p) {
    p.circle(7, 7, 6, '#cfe3ff'); p.circle(7, 7, 6, OUTLINE); p.circle(7, 7, 5, '#eaf2ff'); p.circle(10, 5, 4, '#cfdcf5'); p.px(5, 6, '#b9c9e6'); p.px(6, 10, '#b9c9e6');
    p.rect(6, 14, 3, 7, BRASS); p.rect(3, 21, 9, 2, DARK); p.frame(3, 21, 9, 2, OUTLINE);
  } },
  fir_tree: { w: 16, h: 40, draw(p, t) {
    const G = '#2f6b4a', GL = '#4a8f5e', GD = '#1f4a36';
    for (const [y, r] of [[4, 3], [10, 5], [17, 6], [24, 7]]) for (let k = 0; k < 7; k++) p.hline(8 - Math.min(r, k + 1), y + k, Math.min(r, k + 1) * 2, k % 3 === 2 ? GD : G);
    for (const [y, r] of [[6, 2], [13, 3], [20, 4]]) p.hline(7 - r + 2, y, r, GL);
    star(p, 8, 2, '#f2d36b');
    const bulbs = [[6, 9, '#ff8f8f'], [10, 14, '#ffe08a'], [5, 19, '#9fd0f0'], [11, 22, '#ff8f8f'], [7, 27, '#ffe08a'], [4, 26, '#9fd0f0'], [12, 28, '#c9a3ff']];
    bulbs.forEach(([x, y, c], i) => p.px(x, y, (i + t) % 3 ? c : '#ffffff'));
    p.rect(6, 31, 4, 3, '#6a4330'); p.rect(3, 34, 10, 5, '#b4323d'); p.hline(3, 34, 10, '#d65a5a'); p.vline(8, 34, 5, '#f2d36b');
  } },
  snow_globe: { w: 16, h: 22, draw(p, t) {
    p.rect(3, 15, 10, 5, '#6a4330'); p.hline(3, 15, 10, '#8a5a44'); p.hline(2, 19, 12, '#4a3326');
    p.circle(8, 9, 6, '#cfe3ff'); p.circle(8, 9, 5, '#9fc4e8'); p.ellipse(8, 13, 5, 1, '#f2f0f8');
    p.rect(7, 9, 3, 4, '#2f6b4a'); p.px(8, 8, '#2f6b4a'); p.px(5, 6, '#ffffff'); p.px(6, 5, '#ffffff');
    for (const [x, y] of [[5, 8], [10, 6], [11, 10], [6, 11], [9, 4]]) p.px(x, (y + t) % 12 + 3 > 13 ? y : (y + t) % 12 + 3, '#ffffff');
  } },
  wreath: { w: 16, h: 16, wall: true, draw(p) {
    p.ring(8, 8, 7, '#2a5a3a'); p.ring(8, 8, 6, '#4f9a5a'); p.ring(8, 8, 5, '#6cc070'); p.ring(8, 8, 4, '#3f8a4e'); p.ring(8, 8, 3, '#2a5a3a');
    for (const [x, y] of [[4, 4], [3, 7], [11, 3], [13, 7], [12, 10]]) p.px(x, y, '#9ad88a'); // needle highlights
    for (const [x, y] of [[2, 9], [5, 2], [10, 2], [14, 9], [8, 1], [4, 12]]) { p.px(x, y, '#ff5a5a'); }
    p.px(5, 2, '#ffb0a0'); p.px(10, 2, '#ffb0a0');
    // big bow
    p.rect(4, 12, 3, 3, '#e8323d'); p.rect(10, 12, 3, 3, '#e8323d'); p.rect(7, 13, 3, 2, '#ff6a6a'); p.px(6, 15, '#b4202d'); p.px(10, 15, '#b4202d');
    p.px(8, 15, '#f2d36b');
  } },
  stocking: { w: 16, h: 16, wall: true, draw(p) {
    p.hline(2, 1, 12, '#6a4330');
    p.rect(5, 2, 6, 3, '#f0ebe0'); p.rect(5, 5, 5, 6, '#2e3271'); p.rect(5, 10, 8, 4, '#2e3271'); p.hline(6, 14, 7, '#2e3271');
    p.circle(7, 8, 1, '#f2d36b'); p.px(8, 7, '#2e3271'); p.px(11, 12, '#f2d36b');
  } },
  coven_banner: { w: 32, h: 32, wall: true, draw(p) {
    p.hline(1, 1, 30, '#6a4330'); p.px(0, 1, BRASS); p.px(31, 1, BRASS);
    p.rect(4, 2, 24, 24, '#4a2f6a'); for (let x = 4; x < 28; x += 4) { p.px(x + 1, 26, '#4a2f6a'); p.px(x + 2, 27, '#4a2f6a'); p.px(x + 2, 26, '#4a2f6a'); }
    p.frame(4, 2, 24, 24, '#e6b84a');
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; star(p, 16 + Math.round(Math.cos(a) * 7), 13 + Math.round(Math.sin(a) * 7), ['#e07ba1', '#f2d36b', '#7ab0e0', '#8fd08a', '#c9a0e8'][i]); }
    p.circle(16, 13, 2, '#f2ead0'); p.circle(17, 12, 2, '#4a2f6a');
  } },
  coven_candles: { w: 16, h: 16, draw(p, t) {
    p.ellipse(8, 13, 7, 2, '#6a4330'); p.ellipse(8, 12, 6, 1, '#8a5a3a');
    [[3, 8, '#e07ba1'], [6, 6, '#f2d36b'], [9, 7, '#7ab0e0'], [12, 9, '#8fd08a'], [8, 10, '#c9a0e8']].forEach(([x, y, c], i) => {
      p.rect(x, y, 2, 12 - y, c); p.px(x, y, shade(c, 0.3));
      p.px(x, y - 1 - ((Math.floor((t || 0) * 6) + i) % 2), '#ffcf6e'); p.px(x + 1, y - 1, '#fff2a8');
    });
  } },
  rug_snow: { w: 48, h: 32, rug: true, draw(p) {
    rugBase(p, 48, 32, '#3f6e9a', '#2a4a72');
    p.frame(3, 3, 42, 26, '#f0ebe0'); for (let x = 5; x < 44; x += 3) { p.px(x, 5, '#cfe3ff'); p.px(x, 26, '#cfe3ff'); } for (let y = 6; y < 26; y += 3) { p.px(5, y, '#cfe3ff'); p.px(42, y, '#cfe3ff'); }
    for (const [x, y] of [[14, 15], [24, 13], [34, 16]]) { p.hline(x - 3, y, 7, '#f0ebe0'); p.vline(x, y - 3, 7, '#f0ebe0'); p.px(x - 2, y - 2, '#cfe3ff'); p.px(x + 2, y - 2, '#cfe3ff'); p.px(x - 2, y + 2, '#cfe3ff'); p.px(x + 2, y + 2, '#cfe3ff'); }
  } },
  sunflowers: { w: 16, h: 30, draw(p) {
    for (const [x, y] of [[4, 5], [11, 3], [8, 10]]) { p.vline(x, y + 3, 26 - y - 6, LEAF_D); p.circle(x, y, 3, '#f2c14e'); p.circle(x, y, 1, '#6b4430'); p.px(x - 3, y, '#f7d978'); p.px(x + 3, y, '#f7d978'); }
    p.rect(3, 20, 10, 8, '#4f7fd0'); p.hline(3, 20, 10, '#7aa6e8'); p.frame(3, 20, 10, 8, OUTLINE);
  } },
  lantern_hermit: { w: 16, h: 22, draw(p, t) {
    p.rect(4, 6, 8, 12, '#3a3448'); p.rect(5, 7, 6, 10, '#ffd27a'); p.vline(8, 7, 10, '#3a3448'); p.circle(8, 12, 1 + (t % 2), '#fff3c0');
    p.rect(3, 4, 10, 2, '#3a3448'); p.ring(8, 2, 2, '#3a3448'); p.rect(3, 18, 10, 2, '#3a3448'); p.outline();
  } },
  scales: { w: 16, h: 24, draw(p) {
    p.vline(7, 4, 16, BRASS); p.hline(1, 5, 13, BRASS); p.rect(4, 20, 7, 2, DARK);
    for (const x of [2, 12]) { p.line(x - 1, 9, x - 1 + 1, 5, BRASS); p.ellipse(x, 11, 3, 1, BRASS); }
    p.px(7, 3, '#ffd56b'); p.outline();
  } },
  tower_model: { w: 16, h: 30, draw(p) {
    p.rect(4, 6, 8, 20, '#8f8aa0'); for (let y = 8; y < 26; y += 3) p.hline(4, y, 8, '#7a7590'); p.rect(3, 4, 10, 3, '#8f8aa0'); for (let x = 3; x < 13; x += 2) p.px(x, 3, '#8f8aa0');
    p.rect(7, 18, 2, 3, '#2e2433'); p.rect(7, 10, 2, 2, FLAME); p.line(10, 0, 8, 4, '#fff27a'); p.px(11, 0, '#fff27a'); p.rect(2, 26, 12, 3, DARK); p.outline();
  } },
  lily_pond: { w: 16, h: 16, draw(p) {
    p.ellipse(7, 9, 7, 5, '#8f8aa0'); p.ellipse(7, 9, 6, 4, '#4a8fc0'); p.ellipse(5, 9, 2, 1, LEAF); p.ellipse(10, 10, 2, 1, LEAF); p.px(5, 8, '#f2a0c0'); p.px(6, 8, '#f9d2e0'); p.outline();
  } },
  teaset: { w: 16, h: 16, draw(p) {
    p.ellipse(7, 11, 7, 3, '#c9b8a0'); p.rect(3, 4, 7, 6, '#f2f0f8'); p.hline(3, 4, 7, '#ffffff'); p.px(10, 6, '#f2f0f8'); p.px(11, 5, '#f2f0f8'); p.px(1, 6, '#f2f0f8');
    p.px(6, 2, '#e07ba1'); p.rect(4, 6, 5, 1, '#e07ba1'); p.rect(11, 8, 3, 2, '#f2f0f8'); p.outline();
  } },
  loveseat: { w: 32, h: 26, draw(p) {
    const c = '#c56d8a';
    p.rbox(2, 0, 28, 13, c); p.hline(4, 2, 24, shade(c, 0.3)); p.px(16, 6, shade(c, -0.3)); p.px(9, 6, shade(c, -0.3)); p.px(23, 6, shade(c, -0.3));
    p.rbox(0, 8, 5, 13, shade(c, -0.1)); p.rbox(27, 8, 5, 13, shade(c, -0.1));
    p.rect(5, 12, 22, 8, shade(c, 0.12)); p.vline(16, 12, 8, shade(c, -0.2)); p.hline(5, 12, 22, shade(c, 0.35)); p.frame(5, 12, 22, 8, OUTLINE);
    p.rect(2, 21, 3, 4, DARK); p.rect(27, 21, 3, 4, DARK);
  } },

  // ---------------- rugs (flat, w×h tiles)
  rug_round: { w: 48, h: 32, rug: true, draw(p) {
    for (const [r, c] of [[23, '#a6603f'], [20, '#d89a5e'], [16, '#7a8ec7'], [12, '#e6c27a'], [8, '#b4536a'], [4, '#efe3c8']]) p.ellipse(23, 15, r, Math.round(r * 0.62), c);
  } },
  rug_long: { w: 64, h: 16, rug: true, draw(p) { rugBase(p, 64, 16, '#3d6a49', '#d6a443'); for (let x = 6; x < 58; x += 6) p.px(x, 7, '#d6a443'), p.px(x + 1, 8, '#d6a443'); } },
  rug_pentacle: { w: 48, h: 48, rug: true, draw(p) {
    rugBase(p, 48, 48, '#3a2e5c', '#d6a443'); p.ring(23, 23, 15, '#d6a443');
    const pts = [...Array(5)].map((_, i) => [23 + Math.round(Math.cos(-Math.PI / 2 + i * 2 * Math.PI / 5) * 15), 23 + Math.round(Math.sin(-Math.PI / 2 + i * 2 * Math.PI / 5) * 15)]);
    for (let i = 0; i < 5; i++) p.line(...pts[i], ...pts[(i + 2) % 5], '#d6a443');
  } },
  rug_wands: { w: 48, h: 32, rug: true, draw(p) { rugBase(p, 48, 32, '#b4462f', '#f2c14e'); for (let x = 8; x < 42; x += 8) { p.vline(x, 9, 14, '#6a4330'); p.px(x, 8, '#ffd56b'); p.px(x - 1, 8, '#ff9a3c'); } } },
  rug_cups: { w: 48, h: 32, rug: true, draw(p) { rugBase(p, 48, 32, '#2f6c9a', '#cfe3ff'); for (let x = 5; x < 43; x += 1) p.px(x, 15 + Math.round(Math.sin(x / 3) * 2), '#9fd0f0'), p.px(x, 20 + Math.round(Math.sin(x / 3 + 1) * 2), '#9fd0f0'); } },
  rug_swords: { w: 48, h: 32, rug: true, draw(p) { rugBase(p, 48, 32, '#9aa7c2', '#ffffff'); for (const x of [14, 24, 34]) { p.vline(x, 7, 15, '#e9eef7'); p.hline(x - 2, 20, 5, '#d6a443'); p.vline(x, 21, 3, '#6a4330'); } } },
  rug_pentacles: { w: 48, h: 32, rug: true, draw(p) { rugBase(p, 48, 32, '#5b7d3f', '#e8c36a'); for (const [x, y] of [[14, 15], [33, 15], [24, 11]]) { p.ring(x, y, 4, '#e8c36a'); star(p, x, y, '#e8c36a'); } } },

  // ---------------- wall (on the back wall)
  window_round: { w: 32, h: 32, wall: true, draw(p, t, ctx) {
    const night = ctx?.night;
    p.circle(15, 15, 14, OUTLINE); p.circle(15, 15, 13, OAK); p.circle(15, 15, 11, night ? '#232a5e' : '#9fd0f0');
    if (night) { p.circle(19, 11, 3, '#f2ead0'); p.circle(20, 10, 3, '#232a5e'); for (const [x, y] of [[9, 9], [12, 20], [21, 19], [8, 15]]) p.px(x, y, '#fff6c8'); }
    else { p.ellipse(10, 18, 4, 2, '#ffffff'); p.ellipse(19, 12, 5, 2, '#ffffff'); }
    p.vline(15, 4, 23, OAK); p.hline(4, 15, 23, OAK); p.rect(3, 27, 26, 3, OAK); p.frame(3, 27, 26, 3, OUTLINE);
  } },
  plant_hanging: { w: 16, h: 32, wall: true, draw(p) {
    p.vline(7, 0, 6, '#8f8aa0'); p.rect(3, 6, 10, 5, '#e0d5c0'); p.frame(3, 6, 10, 5, OUTLINE);
    for (const x of [2, 5, 9, 12]) for (let y = 10; y < 12 + (x * 7 % 13); y++) p.px(x + (y % 3 === 0 ? 1 : 0), y, y % 2 ? LEAF : LEAF_D);
  } },
  shelf_wall: { w: 32, h: 16, wall: true, draw(p) {
    wood(p, 0, 11, 32, 3); p.rect(2, 14, 2, 2, DARK); p.rect(28, 14, 2, 2, DARK);
    for (const [x, c, h] of [[3, '#5fe08a', 6], [9, '#e07ba1', 8], [15, '#4f7fd0', 5], [21, '#c08bff', 7], [27, '#f2c14e', 6]]) {
      p.rect(x, 11 - h, 4, h, c); p.vline(x, 11 - h, h, shade(c, 0.3)); p.rect(x + 1, 9 - h, 2, 2, '#c9b8a0'); p.frame(x, 11 - h, 4, h, OUTLINE);
    }
  } },
  painting_moth: { w: 16, h: 16, wall: true, draw(p) {
    p.box(1, 1, 14, 14, BRASS); p.rect(3, 3, 10, 10, '#243050');
    p.px(7, 6, '#efe3c8'); p.px(8, 6, '#efe3c8'); p.vline(7, 7, 4, '#efe3c8'); p.vline(8, 7, 4, '#efe3c8');
    p.rect(4, 5, 3, 3, '#c9b8e8'); p.rect(9, 5, 3, 3, '#c9b8e8'); p.rect(5, 8, 2, 2, '#ad86dc'); p.rect(9, 8, 2, 2, '#ad86dc');
  } },
  clock_wall: { w: 16, h: 16, wall: true, draw(p, t) {
    p.circle(7, 7, 6, OUTLINE); p.circle(7, 7, 5, DARK); p.circle(7, 7, 4, CREAM); p.vline(7, 4, 4, OUTLINE); p.line(7, 7, 7 + (t % 2 ? 2 : 1), 8, OUTLINE);
    p.vline(7, 13, 2, BRASS); p.px(7 + (t % 2 ? 1 : -1), 15, BRASS);
  } },
  herbs_drying: { w: 32, h: 16, wall: true, draw(p) {
    p.hline(1, 1, 30, DARK); p.px(0, 0, OUTLINE); p.px(31, 0, OUTLINE);
    for (const [x, c] of [[4, SAGE], [11, '#b48fd0'], [18, '#6f8f4a'], [25, '#d6a443']]) { p.vline(x + 2, 1, 3, '#8a7a60'); for (let y = 4; y < 13; y++) p.hline(x + (y > 8 ? 0 : 1), y, y > 8 ? 5 : 3, (x + y) % 3 ? c : shade(c, -0.2)); }
  } },
  tapestry_eye: { w: 32, h: 32, wall: true, draw(p) {
    p.hline(0, 0, 32, DARK); p.rect(2, 1, 28, 28, '#5e3c73'); p.frame(2, 1, 28, 28, OUTLINE); for (let x = 3; x < 30; x += 3) p.vline(x, 29, 2, BRASS);
    p.ellipse(15, 14, 9, 5, BRASS); p.ellipse(15, 14, 8, 4, CREAM); p.circle(15, 14, 3, '#4f7fd0'); p.circle(15, 14, 1, OUTLINE);
    for (let i = 0; i < 7; i++) p.vline(8 + i * 2 + (i > 3 ? 1 : 0), 5, 3 - Math.abs(i - 3) % 3, BRASS);
    star(p, 6, 24, BRASS); star(p, 25, 24, BRASS);
  } },
  garland_star: { w: 32, h: 16, wall: true, draw(p, t) {
    for (let x = 0; x < 32; x++) p.px(x, 2 + Math.round(Math.sin(x / 32 * Math.PI) * 5), '#8a7a60');
    for (let i = 0; i < 6; i++) { const x = 3 + i * 5, y = 4 + Math.round(Math.sin(x / 32 * Math.PI) * 5); star(p, x, y + 2, (i + t) % 3 ? '#fff2a8' : '#ffd56b'); }
  } },
  wheel_wall: { w: 16, h: 16, wall: true, draw(p) {
    p.ring(7, 7, 6, BRASS); p.ring(7, 7, 5, shade(BRASS, -0.25)); for (let i = 0; i < 8; i++) p.line(7, 7, 7 + Math.round(Math.cos(i * Math.PI / 4) * 5), 7 + Math.round(Math.sin(i * Math.PI / 4) * 5), BRASS);
    p.circle(7, 7, 1, '#b4536a'); p.outline();
  } },
  banner_majors: { w: 32, h: 32, wall: true, draw(p) {
    p.hline(0, 0, 32, BRASS); p.rect(3, 1, 26, 26, '#2e3271'); p.frame(3, 1, 26, 26, OUTLINE);
    for (let i = 0; i < 4; i++) p.px(3 + i * 8 + 4, 27 + (i % 2), '#2e3271'), p.rect(3 + i * 7, 27, 5, 2 + (i % 2), '#2e3271');
    p.circle(15, 10, 5, '#f2c14e'); p.circle(17, 9, 4, '#2e3271'); star(p, 10, 19, '#efe3c8', true); star(p, 21, 19, '#efe3c8'); p.hline(6, 23, 20, BRASS);
  } },
  letters: { w: 16, h: 16, wall: true, draw(p) {
    p.box(1, 4, 14, 10, OAK); p.rect(3, 1, 5, 6, CREAM); p.frame(3, 1, 5, 6, OUTLINE); p.rect(8, 2, 5, 5, '#f2d6e0'); p.frame(8, 2, 5, 5, OUTLINE); p.px(10, 4, '#b4536a');
  } },
  // world-only pieces
  fireplace: { w: 48, h: 48, wall: true, draw(p, t) {
    p.box(0, 4, 48, 44, '#8f8aa0'); for (let y = 8; y < 46; y += 6) for (let x = (y / 6 & 1) * 4 + 2; x < 46; x += 8) p.hline(x, y, 6, '#7a7590');
    p.rect(0, 2, 48, 5, DARK); p.frame(0, 2, 48, 5, OUTLINE); p.rect(10, 20, 28, 28, '#1d1626');
    p.rect(13, 42, 22, 4, '#6a4330'); for (let i = 0; i < 6; i++) { const h = 6 + ((i * 7 + t * 3) % 8); p.rect(14 + i * 3, 42 - h, 3, h, i % 2 ? FLAME : FLAME2); p.px(15 + i * 3, 41 - h, '#fff3c0'); }
    candle(p, 6, -2 + 2, t); candle(p, 40, 0, t + 1); p.rect(20, -1, 8, 4, '#4f7fd0');
  } },
  telescope: { w: 32, h: 40, draw(p) {
    p.line(4, 38, 15, 24, DARK); p.line(27, 38, 15, 24, DARK); p.line(15, 38, 15, 24, DARK);
    for (let i = 0; i < 22; i++) { const x = 6 + i, y = 22 - Math.round(i * 0.8); p.rect(x, y - 2, 1, 5 - (i > 14 ? 1 : 0), i % 6 === 0 ? shade(BRASS, -0.3) : BRASS); }
    p.circle(28, 4, 3, BRASS); p.circle(28, 4, 2, '#1a2350'); p.outline();
  } },
  counter: { w: 48, h: 32, draw(p, t) {
    wood(p, 0, 6, 48, 6, '#c9b8a0'); p.rect(1, 12, 46, 18, OAK); p.frame(0, 12, 48, 19, OUTLINE);
    for (const x of [3, 19, 35]) { p.rect(x, 14, 12, 14, shade(OAK, 0.08)); p.frame(x, 14, 12, 14, OUTLINE); p.px(x + 10, 20, BRASS); }
    p.rect(4, 0, 7, 7, '#f2f0f8'); p.frame(4, 0, 7, 7, OUTLINE); p.rect(18, 2, 4, 5, '#4f7fd0'); p.frame(18, 2, 4, 5, OUTLINE); p.rect(30, 1, 12, 6, '#d6a443'); p.frame(30, 1, 12, 6, OUTLINE); p.hline(31, 3, 10, '#a06a2a');
  } },
  dining_table: { w: 48, h: 40, draw(p, t) {
    wood(p, 0, 4, 48, 24, OAK); p.rect(6, 8, 36, 16, '#efe3c8'); for (let x = 6; x < 42; x += 4) p.vline(x, 8, 16, '#e2d4b4');
    p.rect(2, 28, 3, 10, DARK); p.rect(43, 28, 3, 10, DARK); p.rect(10, 9, 5, 4, '#fff'); p.rect(32, 15, 5, 4, '#fff'); p.ellipse(24, 14, 4, 3, '#c0683f'); p.px(23, 12, '#f2c14e'); p.px(25, 12, '#e07ba1'); candle(p, 18, 4, t);
  } },
  reading_board: { w: 48, h: 40, draw(p) {
    p.rect(4, 26, 3, 14, DARK); p.rect(41, 26, 3, 14, DARK);
    wood(p, 0, 0, 48, 30, DARK); p.rect(3, 4, 42, 22, '#b98a5a'); for (let i = 0; i < 40; i++) p.px(4 + (i * 13) % 40, 5 + (i * 7) % 20, '#a67a4c');
    for (const [x, y, c] of [[6, 6, CREAM], [17, 8, '#f2d6e0'], [28, 5, CREAM], [36, 10, '#d8e8f5'], [10, 15, '#e8f0d0'], [24, 16, CREAM]]) { p.rect(x, y, 8, 9, c); p.frame(x, y, 8, 9, OUTLINE); p.px(x + 3, y + 1, '#b4536a'); p.hline(x + 2, y + 4, 4, '#9a8f7a'); p.hline(x + 2, y + 6, 3, '#9a8f7a'); }
    p.rect(14, -2, 20, 5, '#5e3c73'); p.frame(14, -2, 20, 5, OUTLINE); p.hline(17, 0, 14, BRASS);
  } },
  bench: { w: 32, h: 22, draw(p) { wood(p, 0, 0, 32, 7); wood(p, 0, 8, 32, 6); p.rect(2, 14, 3, 7, '#3a3448'); p.rect(27, 14, 3, 7, '#3a3448'); } },
  big_shelf: { w: 48, h: 48, draw(p) {
    wood(p, 0, 0, 48, 46, DARK); p.rect(2, 2, 44, 42, shade(DARK, -0.35));
    const R = rng(11), cols = ['#b4536a', '#4f7fd0', '#e8c36a', '#5f9a4a', '#ad86dc', '#d8704d', CREAM, '#3d6a49'];
    for (const sy of [2, 12, 22, 32]) { let x = 3; while (x < 44) { const w = 2 + (R() * 2 | 0), h = 6 + (R() * 3 | 0), c = cols[R() * cols.length | 0]; if (x + w > 45) break; p.rect(x, sy + 9 - h, w, h, c); p.vline(x + w - 1, sy + 9 - h, h, shade(c, -0.25)); x += w; } p.hline(2, sy + 9, 44, OAK); }
  } },
  star_map: { w: 48, h: 32, wall: true, draw(p) {
    // a parchment star chart: a ringed sky disc with constellations, on aged paper
    p.box(0, 0, 48, 32, BRASS); p.rect(2, 2, 44, 28, '#e8d8b0');
    for (const [x, y] of [[3, 3], [44, 4], [4, 28], [43, 27], [20, 3]]) p.px(x, y, '#c9b48a');
    p.circle(24, 16, 12, '#2a2f5f'); p.ring(24, 16, 13, '#8a6a3a'); p.ring(24, 16, 12, '#c9962e');
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; p.px(24 + Math.round(Math.cos(a) * 14), 16 + Math.round(Math.sin(a) * 14), '#8a6a3a'); }
    const R = rng(5); for (let i = 0; i < 18; i++) { const a = R() * 6.28, r = R() * 10; p.px(24 + Math.round(Math.cos(a) * r), 16 + Math.round(Math.sin(a) * r), '#8fa0d8'); }
    for (const [a, b, c, d] of [[17, 10, 21, 13], [21, 13, 26, 11], [26, 11, 29, 15], [19, 20, 24, 22], [24, 22, 28, 19]]) p.line(a, b, c, d, '#c9962e');
    for (const [x, y] of [[17, 10], [21, 13], [26, 11], [29, 15], [19, 20], [24, 22], [28, 19]]) p.px(x, y, '#fff6c8');
    p.circle(7, 8, 2, '#c9962e'); p.px(8, 7, '#e8d8b0'); // little moon in the corner
    for (const [x, y] of [[40, 7], [41, 24], [6, 23]]) { p.px(x, y, '#8a6a3a'); p.px(x - 1, y, '#8a6a3a'); p.px(x + 1, y, '#8a6a3a'); p.px(x, y - 1, '#8a6a3a'); p.px(x, y + 1, '#8a6a3a'); }
  } },
  door: { w: 16, h: 32, wall: true, draw(p) { p.rect(0, 0, 16, 32, DARK); p.rect(2, 2, 12, 30, OAK); p.frame(0, 0, 16, 32, OUTLINE); for (let y = 6; y < 30; y += 8) p.hline(3, y, 10, shade(OAK, -0.2)); p.px(11, 17, BRASS); p.px(11, 18, BRASS); } },
  rug_hall: { w: 64, h: 32, rug: true, draw(p) { rugBase(p, 64, 32, '#7a2f45', '#d6a443'); for (let x = 8; x < 58; x += 8) star(p, x, 15, '#d6a443'); } },
  tree: { w: 32, h: 52, draw(p) {
    p.rect(13, 34, 6, 16, '#6a4330'); p.vline(17, 34, 16, '#4f3124'); p.hline(11, 49, 10, '#4f3124');
    for (const [cx, cy, r] of [[16, 14, 12], [8, 22, 8], [24, 22, 8], [16, 26, 10]]) p.ellipse(cx, cy, r, r - 1, '#3f6e3a');
    for (const [cx, cy, r] of [[15, 12, 9], [9, 20, 5], [23, 20, 5], [16, 23, 7]]) p.ellipse(cx, cy, r, r - 2, '#5f9a4a');
    leaves(p, 13, 10, 6, 21, '#7cb85a'); p.outline();
  } },
  flowers: { w: 16, h: 14, draw(p, t) {
    const R = rng(3); p.ellipse(7, 10, 7, 3, '#3f6e3a');
    for (let i = 0; i < 7; i++) { const x = 2 + R() * 12 | 0, y = 4 + R() * 6 | 0, c = ['#f2a0c0', '#f2d36b', '#f2f0f8', '#b48fd0', '#e8704d'][i % 5]; p.vline(x, y + 1, 3, LEAF_D); p.px(x, y, c); p.px(x - 1, y, c); p.px(x + 1, y, c); p.px(x, y - 1, c); p.px(x, y, '#f2c14e'); }
  } },
  fountain: { w: 48, h: 40, draw(p, t) {
    p.ellipse(23, 26, 23, 12, OUTLINE); p.ellipse(23, 26, 22, 11, '#b8b0c4'); p.ellipse(23, 25, 19, 8, '#4a8fc0');
    for (let i = 0; i < 5; i++) p.hline(10 + ((i * 7 + t * 3) % 24), 22 + i * 1.5 | 0, 4, '#7ab8e0');
    p.rect(20, 8, 7, 18, '#b8b0c4'); p.frame(20, 8, 7, 18, OUTLINE); p.ellipse(23, 8, 7, 3, OUTLINE); p.ellipse(23, 8, 6, 2, '#a59db0'); p.ellipse(23, 7, 4, 1, '#4a8fc0');
    for (let i = 0; i < 4; i++) { p.px(18 - i * 2, 6 + i * 3 + (t % 2), '#cfe8f7'); p.px(28 + i * 2, 6 + i * 3 + ((t + 1) % 2), '#cfe8f7'); }
    p.px(23, 2 + (t % 2), '#ffffff'); p.px(23, 4, '#cfe8f7');
    p.hline(2, 33, 44, '#8a8298'); p.ellipse(23, 33, 21, 4, '#8a8298'); p.ellipse(23, 26, 22, 11, '#00000000');
  } },
  lamppost: { w: 16, h: 42, draw(p, t) {
    p.rect(7, 10, 2, 30, '#3a3448'); p.rect(5, 38, 6, 3, '#3a3448'); p.rect(4, 2, 8, 9, '#3a3448'); p.rect(5, 3, 6, 7, t % 3 ? '#ffd56b' : '#ffe08a'); p.vline(8, 3, 7, '#3a3448'); p.rect(3, 1, 10, 2, '#3a3448'); p.px(8, 0, '#3a3448'); p.outline();
  } },
  hedge: { w: 16, h: 22, draw(p) { p.rbox(0, 2, 16, 18, '#4f8a42'); leaves(p, 8, 9, 6, 9, '#6fae55'); p.hline(1, 19, 14, '#3f6e3a'); } },
  wall_window: { w: 16, h: 24, wall: true, draw(p, t, ctx) { p.rect(1, 2, 14, 18, OUTLINE); p.rect(2, 3, 12, 16, ctx?.night ? '#ffcf6e' : '#4a5a80'); p.vline(7, 3, 16, OAK); p.hline(2, 10, 12, OAK); if (!ctx?.night) { p.px(4, 5, '#8fa8d0'); p.px(5, 6, '#8fa8d0'); } p.rect(0, 19, 16, 3, OAK); p.frame(0, 19, 16, 3, OUTLINE); } },
  big_door: { w: 32, h: 44, wall: true, draw(p) {
    p.rect(0, 4, 32, 40, '#8f8aa0'); p.ellipse(15, 12, 13, 10, '#8f8aa0'); p.ellipse(15, 13, 11, 9, OUTLINE); p.rect(4, 13, 23, 31, OUTLINE);
    p.ellipse(15, 14, 10, 8, DARK); p.rect(5, 14, 21, 30, DARK); p.rect(6, 15, 9, 29, OAK); p.rect(16, 15, 9, 29, OAK); p.ellipse(15, 15, 9, 6, OAK); p.vline(15, 8, 36, DARK);
    for (let y = 20; y < 44; y += 7) { p.hline(6, y, 9, shade(OAK, -0.2)); p.hline(16, y, 9, shade(OAK, -0.2)); } p.px(13, 30, BRASS); p.px(18, 30, BRASS);
  } },
  arch_door: { w: 24, h: 36, wall: true, draw(p) {
    p.ellipse(11, 10, 11, 9, '#8f8aa0'); p.rect(0, 10, 24, 26, '#8f8aa0'); p.ellipse(11, 11, 9, 8, OUTLINE); p.rect(2, 11, 19, 25, OUTLINE);
    p.ellipse(11, 12, 8, 7, OAK); p.rect(3, 12, 17, 24, OAK); for (let x = 5; x < 20; x += 4) p.vline(x, 8, 28, shade(OAK, -0.2)); p.px(16, 24, BRASS);
  } },
  ivy: { w: 16, h: 48, wall: true, draw(p) { const R = rng(4); for (let y = 0; y < 46; y++) { const x = 8 + Math.round(Math.sin(y / 5) * 3); p.px(x, y, LEAF_D); if (y % 3 === 0) { p.px(x - 1 - (R() * 2 | 0), y, LEAF); p.px(x + 1 + (R() * 2 | 0), y + 1, LEAF); } } } },
  sign: { w: 32, h: 12, wall: true, draw(p) { p.box(0, 0, 32, 12, DARK); p.rect(2, 2, 28, 8, OAK); } },
};

// ---------------- wallpaper & flooring: 16×16 tiles
export const TILES = {
  wp_plain(p, x, y) { p.rect(0, 0, 16, 16, '#d9c7b0'); if ((x + y) % 3 === 0) p.px(5, 7, '#cdb9a0'); if ((x * 7 + y) % 5 === 0) p.px(11, 3, '#e3d4bf'); },
  wp_stripes(p) { p.rect(0, 0, 16, 16, '#7a4a72'); p.rect(0, 0, 4, 16, '#8d5a84'); p.rect(8, 0, 4, 16, '#8d5a84'); p.vline(6, 0, 16, '#6a3d63'); p.vline(14, 0, 16, '#6a3d63'); },
  wp_stars(p, x, y) { p.rect(0, 0, 16, 16, '#232a5e'); const R = rng(x * 31 + y * 17); for (let i = 0; i < 3; i++) p.px(R() * 16 | 0, R() * 16 | 0, R() < 0.5 ? '#fff6c8' : '#8fa0d8'); if ((x + y) % 4 === 0) star(p, 8, 8, '#f2d36b'); },
  wp_ivy(p, x, y) { p.rect(0, 0, 16, 16, '#e8dcc4'); p.line(0, 0, 15, 15, '#c9b896'); p.line(15, 0, 0, 15, '#c9b896'); if ((x + y) % 2 === 0) { p.px(4, 8, LEAF); p.px(5, 7, LEAF); p.px(11, 4, LEAF_D); p.px(12, 5, LEAF); } },
  wp_arcana(p, x, y) { p.rect(0, 0, 16, 16, '#4a2f5c'); p.frame(1, 1, 14, 14, '#5e3c73'); const k = (x + y * 3) % 3; if (k === 0) { p.circle(8, 8, 3, '#f2c14e'); } else if (k === 1) { p.circle(8, 8, 3, '#efe3c8'); p.circle(9, 7, 3, '#4a2f5c'); } else star(p, 8, 8, '#efe3c8', true); },
  fl_planks(p, x, y) { p.rect(0, 0, 16, 16, '#b07d52'); for (let j = 0; j < 4; j++) { p.hline(0, j * 4 + 3, 16, '#8f6040'); p.px(((x * 5 + y * 3 + j * 7) % 16), j * 4 + 1, '#9a6a44'); p.vline((j * 5 + x * 3 + y) % 16, j * 4, 3, '#8f6040'); } p.hline(0, 0, 16, '#c08e62'); },
  fl_parquet(p, x, y) {
    const a = (x + y) % 2 ? '#8a5a44' : '#7a4c3a', b = shade(a, 0.12), d = shade(a, -0.18);
    p.rect(0, 0, 16, 16, a);
    if ((x + y) % 2) { for (let i = 0; i < 16; i += 4) { p.vline(i, 0, 16, d); p.px(i + 2, (x * 5 + i) % 14 + 1, b); } }
    else { for (let i = 0; i < 16; i += 4) { p.hline(0, i, 16, d); p.px((y * 7 + i) % 14 + 1, i + 2, b); } }
  },
  fl_checker(p, x, y) { const a = (x + y) % 2 ? '#efe3c8' : '#3b2f55'; p.rect(0, 0, 16, 16, a); p.hline(0, 0, 16, shade(a, 0.15)); p.vline(15, 0, 16, shade(a, -0.15)); },
  fl_stone(p, x, y) { p.rect(0, 0, 16, 16, '#8f8aa0'); const o = y % 2 ? 8 : 0; p.hline(0, 0, 16, '#6e6a82'); p.vline((o + 7) % 16, 0, 16, '#6e6a82'); p.px((x * 3) % 14 + 1, 6, '#a5a1b5'); p.px((x * 5 + y) % 14 + 1, 11, '#7f7a92'); },
  fl_moss(p, x, y) { p.rect(0, 0, 16, 16, '#5f8a4a'); const R = rng(x * 13 + y * 7); for (let i = 0; i < 10; i++) p.px(R() * 16 | 0, R() * 16 | 0, R() < 0.5 ? '#77a35c' : '#4c7340'); if (R() < 0.15) { p.px(7, 7, '#f2f0f8'); p.px(8, 7, '#f2c14e'); } },
  fl_starry(p, x, y) { p.rect(0, 0, 16, 16, '#141a3f'); const R = rng(x * 19 + y * 23); for (let i = 0; i < 4; i++) p.px(R() * 16 | 0, R() * 16 | 0, R() < 0.4 ? '#fff6c8' : '#5a6ab0'); if ((x * 3 + y) % 7 === 0) star(p, 8, 8, '#f2d36b'); },
  // outdoor
  grass(p, x, y) { p.rect(0, 0, 16, 16, '#6fa05a'); const R = rng(x * 101 + y * 37); for (let i = 0; i < 8; i++) { const a = R() * 16 | 0, b = R() * 16 | 0; p.px(a, b, '#83b46a'); p.px(a, b + 1, '#5e8d4c'); } if (R() < 0.08) { p.px(7, 7, ['#f2a0c0', '#f2f0f8', '#f2d36b'][R() * 3 | 0]); } },
  path(p, x, y) { p.rect(0, 0, 16, 16, '#d9c49a'); const R = rng(x * 7 + y * 11); for (let i = 0; i < 6; i++) p.px(R() * 16 | 0, R() * 16 | 0, R() < 0.5 ? '#c4ad82' : '#e6d4ae'); },
  cobble(p, x, y) { p.rect(0, 0, 16, 16, '#a59db0'); for (const [a, b] of [[1, 1], [9, 1], [5, 8], [13, 8]]) { p.rbox(a - (y % 2) * 4, b, 7, 6, '#b8b0c4', '#8a8298'); } },
  water(p, x, y, t = 0) { p.rect(0, 0, 16, 16, '#4a8fc0'); p.hline((x * 5 + t * 2) % 12, 5, 4, '#7ab8e0'); p.hline((x * 3 + 8 + t * 2) % 12, 11, 3, '#7ab8e0'); },
};

export function artFor(id) { return ART[id]; }

export function itemSprite(id, t = 0, ctx = {}) {
  const a = ART[id];
  if (!a) return null;
  const key = `item|${id}|${t}|${ctx.night ? 1 : 0}`;
  return sprite(key, a.w, a.h, p => a.draw(p, t, ctx));
}
export function tileSprite(id, x, y, t = 0) {
  const f = TILES[id];
  // tiles vary by position; cache on a 4×4 repeat for perf (water also animates)
  const vx = x % 4, vy = y % 4;
  return sprite(`tile|${id}|${vx}|${vy}|${t}`, 16, 16, p => f(p, vx, vy, t));
}
export const ANIMATED = new Set(['table_tarot', 'fir_tree', 'snow_globe', 'lamp_candle', 'candles_cluster', 'desk_writing', 'cauldron', 'crystal_ball', 'incense', 'altar', 'orrery', 'portal_mirror', 'lantern_hermit', 'clock_wall', 'garland_star', 'fireplace', 'dining_table', 'coven_candles']);

/** Icon for UI lists: item scaled into a square canvas. */
export function itemIcon(id) {
  const it = ITEM_BY_ID[id];
  if (it && (it.kind === 'wallpaper' || it.kind === 'flooring')) {
    return sprite(`icon|${id}`, 32, 32, p => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const t = new Pix(16, 16); TILES[id](t, x, y); p.stamp(t, x * 16, y * 16); } });
  }
  return itemSprite(id, 0, {});
}

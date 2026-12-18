// Pixel tarot deck: 78 card faces + a back, 44×72. Majors are illustrated; minors use pips;
// courts are figures drawn with the character renderer.
import { Pix, sprite, shade, mix, OUTLINE, rng } from '../engine/gfx.js';
import { CARD_BY_ID } from '../shared/tarot.js';
import { drawCharacter, CHAR_W, CHAR_H } from './character.js';
import { DEFAULT_AVATAR } from '../shared/economy.js';

export const CARD_W = 44, CARD_H = 72;
const GOLD = '#e6b84a', CREAM = '#f4ead2', INK = OUTLINE;
const SUIT_STYLE = {
  wands: { bg: '#f2c48a', bg2: '#e89a5a', sym: '#7a4a2a', acc: '#d8542f' },
  cups: { bg: '#a9cdf0', bg2: '#6f9fd8', sym: '#e6b84a', acc: '#2f5f9a' },
  swords: { bg: '#d6dcec', bg2: '#a7b2cf', sym: '#5a6488', acc: '#e9eef7' },
  pentacles: { bg: '#bfdca0', bg2: '#86b46a', sym: '#c9962e', acc: '#4f7a3a' },
};

// 3×5 font for numerals on the card header
const GLYPH = {
  I: ['111', '010', '010', '010', '111'], V: ['101', '101', '101', '101', '010'], X: ['101', '101', '010', '101', '101'],
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '011', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'], A: ['010', '101', '111', '101', '101'], P: ['110', '101', '110', '100', '100'],
  K: ['101', '110', '100', '110', '101'], Q: ['010', '101', '101', '111', '011'], N: ['101', '111', '111', '101', '101'],
};
function text(p, s, cx, y, c) {
  const w = s.length * 4 - 1; let x = Math.round(cx - w / 2);
  for (const ch of s) { const g = GLYPH[ch]; if (g) g.forEach((row, j) => [...row].forEach((b, i) => b === '1' && p.px(x + i, y + j, c))); x += 4; }
}
const ROMAN = n => n === 0 ? '0' : ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'][n];

// ----- suit symbols (≈7×9)
function symbol(p, suit, x, y, s = SUIT_STYLE[suit]) {
  const c = s.sym, d = shade(c, -0.3), l = shade(c, 0.35);
  switch (suit) {
    case 'wands': p.vline(x + 3, y, 9, c); p.vline(x + 4, y + 1, 8, d); p.px(x + 2, y + 2, '#5f9a4a'); p.px(x + 5, y + 4, '#5f9a4a'); p.px(x + 2, y + 6, '#5f9a4a'); p.px(x + 3, y - 1, l); break;
    case 'cups': p.rect(x + 1, y, 5, 4, c); p.hline(x, y, 7, l); p.rect(x + 2, y + 4, 3, 1, c); p.vline(x + 3, y + 5, 2, c); p.hline(x + 1, y + 7, 5, c); p.px(x + 5, y + 1, d); p.px(x + 2, y + 1, '#ffffff'); break;
    case 'swords': p.vline(x + 3, y, 6, '#eef2fa'); p.vline(x + 4, y + 1, 5, '#b7bfd6'); p.hline(x + 1, y + 6, 5, GOLD); p.vline(x + 3, y + 7, 2, '#6a4330'); p.px(x + 3, y - 1, '#ffffff'); break;
    case 'pentacles': p.circle(x + 3, y + 4, 3, c); p.circle(x + 3, y + 4, 2, shade(c, 0.4)); p.px(x + 3, y + 3, d); p.px(x + 2, y + 4, d); p.px(x + 4, y + 4, d); p.px(x + 3, y + 5, d); p.px(x + 2, y + 6, d); p.px(x + 4, y + 6, d); break;
  }
}

function frame(p, bg, bg2, label, labelBg = '#3b2f55') {
  p.rect(0, 0, CARD_W, CARD_H, CREAM);
  p.frame(0, 0, CARD_W, CARD_H, INK);
  p.px(0, 0, null); // corners rounded below
  for (const [x, y] of [[0, 0], [CARD_W - 1, 0], [0, CARD_H - 1], [CARD_W - 1, CARD_H - 1]]) p.clear(x, y);
  p.px(1, 1, INK); p.px(CARD_W - 2, 1, INK); p.px(1, CARD_H - 2, INK); p.px(CARD_W - 2, CARD_H - 2, INK);
  // header band
  p.rect(3, 3, CARD_W - 6, 8, labelBg); text(p, label, CARD_W / 2, 4, GOLD);
  // art window with vertical gradient
  for (let y = 12; y < CARD_H - 3; y++) p.hline(3, y, CARD_W - 6, mixStep(bg, bg2, (y - 12) / (CARD_H - 15)));
  p.frame(2, 2, CARD_W - 4, CARD_H - 4, shade(CREAM, -0.35));
}
function mixStep(a, b, t) { return mix(a, b, Math.round(t * 5) / 5); }

// figure helper: stamp a character pose into the card at (x,y)
function figure(p, x, y, av, dir = 'down', frameId = 0, flip = false) {
  const L = new Pix(CHAR_W, CHAR_H);
  drawCharacter(L, { ...DEFAULT_AVATAR, ...av }, dir, frameId);
  p.stamp(L, x, y, flip);
}
function flipV(p, x0, y0, w, h) {
  for (let y = 0; y < h / 2; y++) for (let x = 0; x < w; x++) {
    const i = ((y0 + y) * p.w + x0 + x) * 4, j = ((y0 + h - 1 - y) * p.w + x0 + x) * 4;
    for (let k = 0; k < 4; k++) { const t = p.d[i + k]; p.d[i + k] = p.d[j + k]; p.d[j + k] = t; }
  }
}
function sun(p, cx, cy, r, c = '#ffd56b') { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; p.line(cx, cy, cx + Math.round(Math.cos(a) * (r + 3)), cy + Math.round(Math.sin(a) * (r + 3)), shade(c, -0.1)); } p.circle(cx, cy, r, c); p.circle(cx - 1, cy - 1, r - 2, shade(c, 0.3)); }
function moonC(p, cx, cy, r, bg) { p.circle(cx, cy, r, '#f2ead0'); p.circle(cx + Math.ceil(r * 0.6), cy - 1, r, bg); }
function star(p, cx, cy, c, big) { p.px(cx, cy, c); p.px(cx - 1, cy, c); p.px(cx + 1, cy, c); p.px(cx, cy - 1, c); p.px(cx, cy + 1, c); if (big) { p.px(cx, cy - 2, c); p.px(cx, cy + 2, c); p.px(cx - 2, cy, c); p.px(cx + 2, cy, c); } }
function ground(p, y, c) { p.rect(3, y, CARD_W - 6, CARD_H - 3 - y, c); p.hline(3, y, CARD_W - 6, shade(c, 0.25)); }
function pillar(p, x, c) { p.rect(x, 18, 5, 44, c); p.hline(x - 1, 17, 7, shade(c, 0.2)); p.hline(x - 1, 62, 7, shade(c, -0.2)); p.vline(x + 4, 18, 44, shade(c, -0.25)); }

const MAJOR_ART = {
  fool(p) { sun(p, 34, 19, 4); ground(p, 54, '#86b46a'); p.rect(30, 50, 11, 19, '#8f8aa0'); figure(p, 10, 28, { hat: 'hat_flowers', top: 'top_blouse', bottom: 'bottom_shorts', hair: 'long', hairColor: 4 }, 'side', 1);
    p.vline(26, 30, 12, '#6a4330'); p.rect(26, 28, 5, 4, '#b4536a'); p.rect(8, 58, 5, 3, '#ffffff'); p.px(12, 57, '#ffffff'); p.px(8, 59, INK); },
  magician(p) { p.rect(3, 12, 38, 56, '#f4d27a'); for (let x = 5; x < 40; x += 6) { p.px(x, 14, '#e8704d'); p.px(x + 1, 15, '#5f9a4a'); } p.hline(17, 15, 3, INK); p.ring(16, 15, 1, INK); p.ring(21, 15, 1, INK);
    figure(p, 12, 18, { outfit: 'outfit_priestess', cloak: 'cloak_plum', hair: 'bob', hairColor: 0 }); p.vline(31, 18, 10, '#ffffff'); p.rect(5, 50, 34, 4, '#8a5a34'); p.rect(5, 54, 34, 14, '#a0704a');
    symbol(p, 'wands', 5, 41); symbol(p, 'cups', 13, 44); symbol(p, 'swords', 22, 42); symbol(p, 'pentacles', 31, 42); },
  priestess(p) { p.rect(3, 12, 38, 56, '#2f3e7a'); pillar(p, 4, '#2a1d33'); pillar(p, 35, '#e9eef7'); p.rect(9, 14, 26, 32, '#4f7fd0'); for (let i = 0; i < 5; i++) p.circle(12 + i * 5, 26 + (i % 2) * 6, 1, '#b4536a');
    figure(p, 12, 22, { outfit: 'outfit_priestess', hat: 'hat_crown', hair: 'long', hairColor: 0, skin: 1 }); moonC(p, 22, 62, 4, '#2f3e7a'); },
  empress(p) { ground(p, 46, '#c9b04a'); for (let x = 4; x < 40; x += 3) p.vline(x, 44 + (x % 2), 4, '#e6c75a'); p.rect(3, 12, 38, 32, '#9fd0a0'); p.circle(8, 18, 5, '#5f9a4a'); p.circle(36, 20, 5, '#5f9a4a');
    figure(p, 12, 24, { outfit: 'outfit_dress', hat: 'hat_crown', hair: 'wavy', hairColor: 4, skin: 1 }); for (let i = 0; i < 6; i++) star(p, 12 + i * 4, 16 + (i % 2), '#ffffff'); },
  emperor(p) { p.rect(3, 12, 38, 56, '#d8704d'); p.rect(3, 40, 38, 28, '#8f8aa0'); p.rect(8, 26, 28, 34, '#8f8aa0'); p.frame(8, 26, 28, 34, INK); p.circle(9, 28, 2, '#efe3c8'); p.circle(34, 28, 2, '#efe3c8');
    figure(p, 12, 26, { outfit: 'outfit_robe', cloak: 'cloak_plum', hat: 'hat_crown', hair: 'shaved', hairColor: 6, skin: 3 }); p.vline(31, 30, 18, GOLD); p.circle(31, 29, 1, GOLD); },
  hierophant(p) { p.rect(3, 12, 38, 56, '#b9b6c9'); pillar(p, 4, '#8f8aa0'); pillar(p, 35, '#8f8aa0'); figure(p, 12, 20, { outfit: 'outfit_robe', hat: 'hat_crown', hair: 'shaved', skin: 2 });
    p.hline(14, 18, 12, GOLD); p.hline(15, 17, 10, GOLD); for (const x of [16, 25]) { p.vline(x, 56, 7, GOLD); p.ring(x, 55, 1, GOLD); p.px(x + 1, 61, GOLD); } },
  lovers(p) { p.rect(3, 12, 38, 56, '#9fd0f0'); sun(p, 22, 18, 4); p.ellipse(22, 26, 10, 3, '#e07ba1'); ground(p, 58, '#86b46a');
    figure(p, 2, 30, { top: 'top_tunic', bottom: 'bottom_trousers', hair: 'pixie', hairColor: 1 }, 'side', 0); figure(p, 22, 30, { outfit: 'outfit_dress', hair: 'long', hairColor: 3, skin: 4 }, 'side', 0, true);
    p.circle(22, 40, 2, '#e07ba1'); p.px(21, 38, '#e07ba1'); p.px(23, 38, '#e07ba1'); },
  chariot(p) { p.rect(3, 12, 38, 56, '#9fd0f0'); for (let i = 0; i < 6; i++) star(p, 6 + i * 6, 15, '#ffffff'); ground(p, 58, '#c9b896'); figure(p, 12, 16, { outfit: 'outfit_robe', hat: 'hat_crown', hair: 'bob', hairColor: 2 });
    p.rect(8, 38, 28, 16, '#8f8aa0'); p.frame(8, 38, 28, 16, INK); star(p, 22, 45, GOLD, true); p.rect(4, 56, 11, 9, '#2a1d33'); p.rect(29, 56, 11, 9, '#efe3c8'); p.frame(29, 56, 11, 9, INK); p.circle(14, 54, 3, '#6a4330'); p.circle(30, 54, 3, '#6a4330'); },
  strength(p) { p.rect(3, 12, 38, 56, '#f4d27a'); ground(p, 54, '#86b46a'); p.hline(17, 15, 3, INK); p.ring(16, 15, 1, INK); p.ring(21, 15, 1, INK);
    figure(p, 4, 22, { outfit: 'outfit_dress', hat: 'hat_flowers', hair: 'long', hairColor: 4 }, 'side', 0);
    p.ellipse(31, 50, 9, 6, '#e8a04a'); p.circle(28, 45, 5, '#c97a2a'); p.circle(28, 46, 3, '#e8a04a'); p.px(27, 45, INK); p.px(30, 45, INK); p.rect(36, 54, 2, 4, '#e8a04a'); p.rect(25, 54, 2, 4, '#e8a04a'); p.outline(); },
  hermit(p) { p.rect(3, 12, 38, 56, '#2a2f5e'); for (let i = 0; i < 10; i++) { const R = rng(i + 4); p.px(4 + R() * 36 | 0, 13 + R() * 25 | 0, '#8fa0d8'); } p.ellipse(22, 64, 22, 6, '#e9eef7');
    figure(p, 8, 28, { outfit: 'outfit_robe', hat: 'hat_hood', hair: 'shaved', hairColor: 6, skin: 2 }, 'side', 0); p.rect(30, 34, 5, 7, '#ffd27a'); p.frame(30, 34, 5, 7, INK); star(p, 32, 37, '#ffffff'); p.vline(26, 32, 28, '#a0704a'); },
  wheel(p) { p.rect(3, 12, 38, 56, '#7ab0e0'); p.ellipse(9, 18, 5, 2, '#ffffff'); p.ellipse(35, 64, 5, 2, '#ffffff'); p.circle(22, 40, 14, '#e6b84a'); p.circle(22, 40, 12, '#d6743a'); p.circle(22, 40, 8, '#e6b84a'); p.circle(22, 40, 3, '#4f7fd0');
    for (let i = 0; i < 8; i++) p.line(22, 40, 22 + Math.round(Math.cos(i * Math.PI / 4) * 12), 40 + Math.round(Math.sin(i * Math.PI / 4) * 12), '#2a1d33'); for (const [x, y] of [[6, 14], [36, 14], [6, 64], [36, 64]]) star(p, x, y, '#efe3c8', true); },
  justice(p) { p.rect(3, 12, 38, 56, '#b4323d'); pillar(p, 4, '#8f8aa0'); pillar(p, 35, '#8f8aa0'); figure(p, 12, 24, { outfit: 'outfit_robe', hat: 'hat_crown', hair: 'bob', hairColor: 3 });
    p.vline(12, 16, 22, '#e9eef7'); p.hline(10, 36, 5, GOLD); p.hline(26, 32, 11, GOLD); p.vline(31, 30, 4, GOLD); p.ellipse(26, 36, 2, 1, GOLD); p.ellipse(36, 36, 2, 1, GOLD); },
  hanged(p) { p.rect(3, 12, 38, 56, '#86b46a'); p.rect(6, 14, 32, 3, '#6a4330'); p.rect(6, 14, 3, 54, '#6a4330'); p.rect(35, 14, 3, 54, '#6a4330'); p.vline(22, 17, 4, '#efe3c8');
    const L = new Pix(44, 72); figure(L, 12, 22, { top: 'top_tunic', bottom: 'bottom_trousers', hair: 'pixie', hairColor: 2 }); flipV(L, 0, 0, 44, 72); p.stamp(L, 0, 8); p.ring(22, 58, 5, '#ffd56b'); },
  death(p) { p.rect(3, 12, 38, 56, '#3b2f55'); sun(p, 22, 48, 5, '#f2c14e'); p.rect(6, 42, 6, 26, '#8f8aa0'); p.rect(32, 42, 6, 26, '#8f8aa0'); ground(p, 60, '#2a1d33');
    p.vline(12, 16, 26, '#c9b8a0'); p.rect(13, 16, 16, 11, '#1d1626'); p.frame(13, 16, 16, 11, INK); p.circle(21, 21, 3, '#ffffff'); p.circle(21, 21, 1, '#f2c14e'); for (let i = 0; i < 4; i++) p.px(18 + i * 2, 26, '#ffffff');
    for (let i = 0; i < 4; i++) { p.circle(8 + i * 9, 34 - (i % 2) * 2, 1, '#e9eef7'); } },
  temperance(p) { p.rect(3, 12, 38, 56, '#a9cdf0'); sun(p, 36, 16, 3); ground(p, 56, '#86b46a'); p.ellipse(22, 62, 8, 3, '#4a8fc0');
    p.ellipse(8, 32, 6, 9, '#efe3c8'); p.ellipse(36, 32, 6, 9, '#efe3c8'); figure(p, 12, 22, { outfit: 'outfit_priestess', hair: 'long', hairColor: 5 });
    symbol(p, 'cups', 6, 40, { sym: GOLD }); symbol(p, 'cups', 31, 34, { sym: GOLD }); for (let i = 0; i < 18; i++) p.px(13 + i, 41 - Math.round(Math.sin(i / 18 * Math.PI) * 5), '#4a8fc0'); },
  devil(p) { p.rect(3, 12, 38, 56, '#1d1626'); star(p, 22, 15, '#e9eef7', true); p.ellipse(22, 26, 12, 6, '#6c3a5f'); figure(p, 12, 16, { outfit: 'outfit_robe', hair: 'mohawk', hairColor: 0, skin: 6 });
    p.px(14, 22, '#f2c14e'); p.px(13, 21, '#f2c14e'); p.px(26, 22, '#f2c14e'); p.px(27, 21, '#f2c14e'); p.rect(14, 48, 16, 4, '#5a4a6e'); for (let x = 6; x < 38; x += 3) p.px(x, 58 + (x % 2), '#8f8aa0');
    figure(p, -2, 40, { top: 'top_tunic', bottom: 'bottom_shorts', hair: 'pixie' }, 'side', 0); figure(p, 26, 40, { top: 'top_tunic', bottom: 'bottom_skirt', hair: 'long' }, 'side', 0, true); },
  tower(p) { p.rect(3, 12, 38, 56, '#2a2f5e'); for (let i = 0; i < 8; i++) { const R = rng(i); p.px(5 + R() * 34 | 0, 14 + R() * 50 | 0, '#ffd56b'); }
    p.rect(14, 26, 14, 40, '#8f8aa0'); for (let y = 29; y < 66; y += 4) p.hline(14, y, 14, '#7a7590'); p.rect(12, 22, 18, 5, '#e6b84a'); for (let x = 13; x < 30; x += 3) p.px(x, 21, '#e6b84a');
    p.line(36, 12, 30, 20, '#fff27a'); p.line(30, 20, 34, 22, '#fff27a'); p.line(34, 22, 26, 30, '#fff27a'); p.rect(18, 34, 6, 6, '#ff9a3c'); p.px(20, 33, '#ffd56b'); p.rect(18, 52, 6, 8, '#1d1626'); p.rect(16, 42, 3, 4, '#ff9a3c'); },
  star(p) { p.rect(3, 12, 38, 56, '#1e2a6a'); ground(p, 58, '#5f9a4a'); p.ellipse(32, 62, 9, 3, '#4a8fc0');
    star(p, 22, 18, '#fff2a8', true); p.circle(22, 18, 1, '#ffffff'); for (const [x, y] of [[8, 16], [36, 16], [6, 26], [38, 26], [12, 32], [32, 32], [22, 30]]) star(p, x, y, '#fff2a8');
    figure(p, 10, 30, { outfit: 'outfit_dress', hair: 'long', hairColor: 4 }, 'down', 'sit'); for (let i = 0; i < 6; i++) p.px(30 + (i % 2), 50 + i, '#7ab8e0'); },
  moon(p) { p.rect(3, 12, 38, 56, '#2a2f5e'); p.circle(22, 22, 7, '#f2ead0'); p.circle(24, 21, 6, '#e6dcb8'); p.px(20, 21, '#8a8270'); p.px(21, 24, '#8a8270');
    for (const x of [4, 33]) { p.rect(x, 36, 7, 22, '#8f8aa0'); p.rect(x + 2, 40, 3, 4, '#ffd27a'); } p.rect(3, 56, 38, 12, '#3f6e3a'); p.ellipse(22, 64, 9, 3, '#4a8fc0');
    p.rect(11, 49, 5, 4, '#efe3c8'); p.px(11, 48, '#efe3c8'); p.rect(28, 49, 5, 4, '#8f8aa0'); p.px(32, 48, '#8f8aa0'); for (let y = 54; y < 64; y++) p.px(22 + (y % 2), y, '#d9c49a'); p.px(22, 65, '#d8542f'); p.px(23, 65, '#d8542f'); },
  sun(p) { p.rect(3, 12, 38, 56, '#9fd0f0'); sun(p, 22, 22, 7); p.px(20, 21, INK); p.px(24, 21, INK); p.hline(21, 25, 3, '#c97a2a'); ground(p, 54, '#8f8aa0');
    for (let x = 4; x < 40; x += 6) { p.vline(x + 2, 44, 10, '#3f6e3a'); p.circle(x + 2, 43, 2, '#f2c14e'); }
    figure(p, 12, 30, { top: 'top_tunic', bottom: 'bottom_shorts', hat: 'hat_flowers', hair: 'curly', hairColor: 4, skin: 1 }, 'down', 1); p.rect(8, 58, 28, 7, '#efe3c8'); p.frame(8, 58, 28, 7, INK); },
  judgement(p) { p.rect(3, 12, 38, 56, '#a9cdf0'); p.ellipse(22, 18, 16, 6, '#ffffff'); figure(p, 12, 4, { outfit: 'outfit_priestess', hair: 'curly', hairColor: 4 }); p.line(28, 20, 36, 14, GOLD); p.px(37, 13, GOLD); p.px(37, 15, GOLD);
    p.rect(3, 50, 38, 18, '#4a8fc0'); for (const x of [3, 17, 31]) { p.rect(x, 52, 10, 6, '#8f8aa0'); figure(p, x - 5, 30, { hair: 'pixie', hairColor: x % 5, top: 'top_tunic', bottom: 'bottom_trousers' }, 'up', 0); } },
  world(p) { p.rect(3, 12, 38, 56, '#2f3e7a'); p.ellipse(22, 40, 13, 20, '#5f9a4a'); p.ellipse(22, 40, 10, 17, '#2f3e7a'); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; p.px(22 + Math.round(Math.cos(a) * 12), 40 + Math.round(Math.sin(a) * 19), '#7cb85a'); }
    figure(p, 12, 24, { outfit: 'outfit_dress', hair: 'wavy', hairColor: 7, cloak: 'cloak_plum' }, 'down', 1); p.px(22, 21, '#b4536a'); p.px(22, 59, '#b4536a');
    for (const [x, y, c] of [[7, 16, '#efe3c8'], [37, 16, '#e6b84a'], [7, 64, '#c97a2a'], [37, 64, '#8f8aa0']]) p.circle(x, y, 2, c); },
};

const COURT = {
  page: { hat: 'hat_beret', top: 'top_tunic', bottom: 'bottom_shorts', hair: 'pixie' },
  knight: { hat: 'hat_hood', top: 'top_vest', bottom: 'bottom_trousers', cloak: 'cloak_green', hair: 'bob' },
  queen: { hat: 'hat_crown', outfit: 'outfit_dress', hair: 'long', cloak: 'cloak_plum' },
  king: { hat: 'hat_crown', outfit: 'outfit_robe', hair: 'shaved', cloak: 'cloak_night' },
};
const PIPS = {
  1: [[0.5, 0.5]], 2: [[0.5, 0.2], [0.5, 0.8]], 3: [[0.5, 0.15], [0.5, 0.5], [0.5, 0.85]], 4: [[0.25, 0.2], [0.75, 0.2], [0.25, 0.8], [0.75, 0.8]],
  5: [[0.25, 0.2], [0.75, 0.2], [0.5, 0.5], [0.25, 0.8], [0.75, 0.8]], 6: [[0.25, 0.15], [0.75, 0.15], [0.25, 0.5], [0.75, 0.5], [0.25, 0.85], [0.75, 0.85]],
  7: [[0.25, 0.12], [0.75, 0.12], [0.5, 0.32], [0.25, 0.52], [0.75, 0.52], [0.25, 0.88], [0.75, 0.88]],
  8: [[0.25, 0.12], [0.75, 0.12], [0.5, 0.32], [0.25, 0.5], [0.75, 0.5], [0.5, 0.68], [0.25, 0.88], [0.75, 0.88]],
  9: [[0.25, 0.1], [0.75, 0.1], [0.25, 0.37], [0.75, 0.37], [0.5, 0.5], [0.25, 0.63], [0.75, 0.63], [0.25, 0.9], [0.75, 0.9]],
  10: [[0.25, 0.1], [0.75, 0.1], [0.5, 0.24], [0.25, 0.38], [0.75, 0.38], [0.25, 0.62], [0.75, 0.62], [0.5, 0.76], [0.25, 0.9], [0.75, 0.9]],
};
const SUIT_LOOK = { wands: { hairColor: 3, skin: 2 }, cups: { hairColor: 8, skin: 1 }, swords: { hairColor: 6, skin: 4 }, pentacles: { hairColor: 1, skin: 5 } };
const SUIT_CLOTH = { wands: 'cloak_plum', cups: 'cloak_night', swords: 'cloak_night', pentacles: 'cloak_green' };

// ----- minor arcana vignettes: each numbered card gets a little scene under its pips
const SKIN = '#f0c8a0', SKIN_D = '#c99a78';
const GROUND = { wands: '#d8a060', cups: '#7ab060', swords: '#9aa0b8', pentacles: '#6aa04a' };
const SUIT_FOLK = { wands: '#b4536a', cups: '#3f6fb0', swords: '#5a6488', pentacles: '#7a5a2a' };
const G = 62; // ground line
function grnd(p, c, y = G) { p.rect(3, y, 38, CARD_H - 3 - y, c); p.hline(3, y, 38, shade(c, 0.25)); }
function water(p, y, x = 3, w = 38) { p.rect(x, y, w, CARD_H - 3 - y, '#4f7fc0'); for (let i = 0; i < w; i += 5) p.px(x + i + (y % 2), y + 2, '#9cc4ee'); p.hline(x, y, w, '#7aa8e0'); }
/** a 3×9 person: feet at (x..x+2, y+8) */
function folk(p, x, y, col, { arms = null, hair = '#5a3a26', lie = false, dark = false } = {}) {
  const sk = dark ? SKIN_D : SKIN;
  if (lie) { p.rect(x, y, 2, 3, sk); p.px(x, y, hair); p.rect(x + 2, y, 5, 3, col); p.hline(x + 7, y + 1, 2, shade(col, -0.3)); return; }
  p.rect(x, y, 3, 3, sk); p.hline(x, y, 3, hair);
  p.rect(x, y + 3, 3, 4, col); p.px(x, y + 7, shade(col, -0.35)); p.px(x + 2, y + 7, shade(col, -0.35)); p.px(x, y + 8, INK); p.px(x + 2, y + 8, INK);
  if (arms === 'up') { p.px(x - 1, y + 2, sk); p.px(x + 3, y + 2, sk); p.px(x - 1, y + 3, col); p.px(x + 3, y + 3, col); }
  else if (arms === 'out') { p.px(x - 1, y + 4, sk); p.px(x + 3, y + 4, sk); }
}
const cupS = (p, x, y, c = GOLD) => { p.rect(x, y, 3, 2, c); p.px(x + 1, y + 2, c); p.hline(x, y + 3, 3, shade(c, -0.2)); };
const wandS = (p, x, y, h = 9) => { p.vline(x, y, h, '#7a4a2a'); p.px(x - 1, y + 1, '#5f9a4a'); p.px(x + 1, y + 3, '#5f9a4a'); };
const swordS = (p, x, y, h = 8) => { p.vline(x, y, h - 3, '#eef2fa'); p.hline(x - 1, y + h - 3, 3, GOLD); p.vline(x, y + h - 2, 2, '#6a4330'); };
const coinS = (p, x, y) => { p.rect(x, y, 3, 3, '#e6b84a'); p.px(x + 1, y + 1, '#a8781e'); };
const heart = (p, x, y, c) => { p.hline(x, y, 2, c); p.hline(x + 3, y, 2, c); p.hline(x, y + 1, 5, c); p.hline(x + 1, y + 2, 3, c); p.px(x + 2, y + 3, c); };
const cloud = (p, x, y, c = '#f2f4fa') => { p.rect(x + 1, y, 5, 2, c); p.rect(x, y + 1, 8, 2, c); p.hline(x + 1, y + 3, 6, shade(c, -0.15)); };
const hill = (p, cx, w, h, c) => { for (let i = 0; i < h; i++) { const hw = Math.round(w * (i + 1) / h / 2), x0 = Math.max(3, cx - hw), x1 = Math.min(41, cx + hw); if (x1 > x0) p.hline(x0, G - h + i, x1 - x0, c); } };
const boat = (p, x, y, c = '#7a4a2a') => { p.hline(x, y, 9, c); p.hline(x + 1, y + 1, 7, shade(c, -0.25)); p.vline(x + 4, y - 5, 5, '#5a3a26'); p.rect(x + 5, y - 5, 3, 3, CREAM); };
const sky = (p, c, y0 = 48, y1 = G) => { for (let y = y0; y < y1; y++) p.hline(3, y, 38, c); };

const SCENES = {
  wands: {
    2: p => { hill(p, 12, 20, 4, '#c98a4a'); p.rect(26, 54, 15, 8, '#b0a090'); p.hline(26, 54, 15, '#d0c4b4'); folk(p, 31, 45, '#b4536a'); p.circle(36, 51, 1, '#5aa0d8'); },
    3: p => { water(p, 58, 3, 24); boat(p, 8, 57); folk(p, 32, 53, '#b4536a', { hair: '#c97a2a' }); },
    4: p => { p.rect(8, 50, 2, 12, '#7a4a2a'); p.rect(34, 50, 2, 12, '#7a4a2a'); p.line(9, 50, 22, 54, '#5f9a4a'); p.line(22, 54, 35, 50, '#5f9a4a'); [12, 17, 22, 27, 32].forEach(x => p.px(x, 52 + (x === 22 ? 2 : 1), '#e07ba1')); folk(p, 17, 53, '#e0a03c', { arms: 'up' }); folk(p, 24, 53, '#b4536a', { arms: 'up', hair: '#e6b84a' }); },
    5: p => { [[9, '#b4536a'], [18, '#3f6fb0'], [28, '#5f9a4a']].forEach(([x, c]) => folk(p, x, 53, c, { arms: 'up' })); p.line(7, 50, 14, 46, '#7a4a2a'); p.line(16, 46, 24, 50, '#7a4a2a'); p.line(26, 50, 34, 46, '#7a4a2a'); },
    6: p => { [8, 13, 29, 34].forEach(x => { p.rect(x, 57, 3, 3, SKIN_D); p.hline(x, 57, 3, '#5a3a26'); }); folk(p, 20, 51, '#b4536a', { arms: 'up' }); p.ring(21, 47, 2, '#5f9a4a'); },
    7: p => { hill(p, 22, 34, 8, '#c98a4a'); folk(p, 20, 45, '#b4536a', { arms: 'out' }); wandS(p, 24, 42, 10); [8, 13, 31, 36].forEach(x => p.vline(x, 56, 6, '#7a4a2a')); },
    8: p => { water(p, 59); hill(p, 34, 14, 5, '#5f9a4a'); for (let i = 0; i < 4; i++) p.line(6 + i * 4, 49 + i, 26 + i * 4, 55 + i, '#7a4a2a'); },
    9: p => { for (let x = 6; x < 40; x += 4) if (x < 18 || x > 26) wandS(p, x, 50, 12); folk(p, 20, 53, '#b4536a'); p.hline(20, 53, 3, '#ffffff'); wandS(p, 24, 50, 12); },
    10: p => { folk(p, 22, 54, '#b4536a', { arms: 'up' }); for (let i = 0; i < 5; i++) p.line(15 + i * 2, 47 + i, 21 + i * 2, 53 + i, '#7a4a2a'); p.rect(33, 54, 6, 8, '#b0a090'); p.px(35, 52, '#b0a090'); },
  },
  cups: {
    2: p => { folk(p, 13, 53, '#3f6fb0', { arms: 'out' }); folk(p, 27, 53, '#b4536a', { arms: 'out', hair: '#e6b84a' }); cupS(p, 16, 55); cupS(p, 24, 55); heart(p, 19, 49, '#e07ba1'); },
    3: p => { [[11, '#3f6fb0'], [20, '#e07ba1'], [29, '#e0a03c']].forEach(([x, c]) => { folk(p, x, 53, c, { arms: 'up' }); cupS(p, x, 48); }); },
    4: p => { p.circle(10, 52, 6, '#4f8a3a'); p.vline(10, 56, 6, '#6a4330'); folk(p, 15, 53, '#3f6fb0'); cloud(p, 28, 48); cupS(p, 32, 52); [6, 12, 18].forEach(x => cupS(p, x + 18, 58)); },
    5: p => { water(p, 60, 26, 15); folk(p, 18, 52, '#2f2f4a', { hair: '#2f2f4a' }); p.rect(17, 55, 5, 6, '#2f2f4a'); [[8, 59], [11, 60], [14, 59]].forEach(([x, y]) => { p.hline(x, y, 3, GOLD); p.px(x + 3, y, '#5a90d0'); }); cupS(p, 26, 56); cupS(p, 31, 56); },
    6: p => { p.rect(28, 50, 12, 12, '#c9a07a'); p.rect(28, 49, 12, 1, '#a07a5a'); folk(p, 11, 54, '#e07ba1', { hair: '#e6b84a' }); folk(p, 18, 55, '#3f6fb0'); cupS(p, 15, 51); [15, 16, 17].forEach((x, i) => p.px(x, 50, ['#e07ba1', '#ffffff', '#f2d36b'][i])); },
    7: p => { folk(p, 6, 53, '#2f2f4a', { arms: 'out' }); for (let i = 0; i < 3; i++) { cloud(p, 13 + i * 9, 48 + (i % 2) * 5); cupS(p, 15 + i * 9, 45 + (i % 2) * 5, ['#e6b84a', '#e07ba1', '#b0e0f0'][i]); } },
    8: p => { p.circle(34, 50, 3, '#f2ead0'); p.circle(35, 49, 3, mix('#a9cdf0', '#6f9fd8', 0.7)); hill(p, 30, 22, 8, '#5a6a8a'); folk(p, 27, 52, '#b4536a'); [6, 10, 14, 8, 12].forEach((x, i) => cupS(p, x, i < 3 ? 58 : 54)); },
    9: p => { p.rect(6, 52, 32, 2, '#a07a5a'); for (let i = 0; i < 6; i++) cupS(p, 7 + i * 5, 48); p.rect(18, 55, 8, 7, '#8a5a3a'); folk(p, 20, 53, '#3f6fb0', { arms: 'out' }); },
    10: p => { for (const [r, c] of [[16, '#e07b7b'], [15, '#f2d36b'], [14, '#7ab060'], [13, '#5aa0d8'], [12, '#a77bd8']]) for (let a = 0; a <= 32; a++) { const t = Math.PI * a / 32; p.px(22 + Math.round(Math.cos(t) * r), 62 - Math.round(Math.sin(t) * (r - 4)), c); } folk(p, 12, 53, '#3f6fb0', { arms: 'up' }); folk(p, 18, 53, '#e07ba1', { arms: 'up', hair: '#e6b84a' }); folk(p, 25, 56, '#e0a03c'); p.rect(25, 56, 3, 3, SKIN); folk(p, 30, 56, '#7ab060'); },
  },
  swords: {
    2: p => { water(p, 58); folk(p, 20, 52, '#eef2fa', { hair: '#2f2f4a' }); p.hline(20, 53, 3, '#2f2f4a'); p.line(14, 49, 28, 58, '#eef2fa'); p.line(29, 49, 15, 58, '#eef2fa'); p.circle(34, 50, 2, '#f2ead0'); },
    3: p => { sky(p, '#7f88a6'); heart(p, 18, 50, '#d8504f'); p.rect(18, 51, 7, 3, '#d8504f'); p.line(15, 49, 28, 57, '#eef2fa'); p.vline(21, 46, 12, '#eef2fa'); p.line(28, 49, 15, 57, '#eef2fa'); for (let i = 0; i < 9; i++) p.px(5 + i * 4, 48 + (i * 7) % 12, '#b8c8e8'); },
    4: p => { p.rect(8, 56, 28, 6, '#b0b4c4'); p.hline(8, 56, 28, '#d6dae6'); folk(p, 12, 53, '#5a6488', { lie: true }); p.rect(12, 53, 2, 3, '#d6dae6'); swordS(p, 30, 46, 8); },
    5: p => { folk(p, 10, 53, '#5a6488', { arms: 'out' }); swordS(p, 7, 50); swordS(p, 14, 50); folk(p, 26, 54, '#8a8090'); folk(p, 32, 54, '#8a8090'); [20, 23].forEach(x => p.hline(x, 61, 5, '#eef2fa')); cloud(p, 24, 47, '#c8ccda'); },
    6: p => { water(p, 57); p.hline(9, 58, 20, '#7a4a2a'); p.hline(10, 59, 18, '#5a3a26'); folk(p, 22, 50, '#5a6488'); folk(p, 14, 51, '#8a8090'); p.vline(28, 48, 10, '#6a4330'); for (let i = 0; i < 4; i++) p.vline(12 + i * 3, 54, 4, '#eef2fa'); },
    7: p => { p.rect(30, 50, 10, 12, '#b0a090'); p.rect(31, 48, 3, 2, '#d8504f'); folk(p, 16, 53, '#5a6488', { arms: 'out' }); for (let i = 0; i < 3; i++) p.line(12 + i, 52 + i, 18 + i, 58 - i, '#eef2fa'); [33, 36].forEach(x => p.vline(x, 56, 6, '#eef2fa')); },
    8: p => { folk(p, 20, 52, '#d6c8a8'); p.hline(20, 53, 3, '#2f2f4a'); [55, 57].forEach(y => p.hline(19, y, 5, '#8a5a3a')); [6, 10, 14, 28, 32, 36].forEach(x => swordS(p, x, 52, 10)); },
    9: p => { sky(p, '#2f3050'); p.rect(8, 55, 28, 7, '#8a6a4a'); p.rect(10, 53, 24, 4, '#efe3c8'); p.rect(26, 53, 8, 4, '#c8a0d0'); folk(p, 14, 48, '#efe3c8', { arms: 'up' }); for (let i = 0; i < 9; i++) p.hline(4 + (i % 2) * 2, 49 + i * 1, 1, '#eef2fa'); },
    10: p => { sky(p, '#e6b84a', 54, 58); sky(p, '#2f3050', 48, 54); folk(p, 9, 58, '#5a6488', { lie: true }); for (let i = 0; i < 5; i++) p.vline(12 + i * 3, 49 + (i % 2), 9, '#eef2fa'); p.hline(9, 61, 12, '#d8504f'); },
  },
  pentacles: {
    2: p => { water(p, 58); boat(p, 30, 57); folk(p, 18, 51, '#e0a03c', { arms: 'out' }); coinS(p, 13, 50); coinS(p, 25, 50); for (let i = 0; i < 8; i++) p.px(15 + i, 48 + Math.round(Math.sin(i / 7 * Math.PI * 2) * 1.5), '#5f9a4a'); },
    3: p => { p.rect(24, 47, 15, 15, '#b0a090'); p.rect(28, 51, 7, 11, '#5a5068'); p.px(31, 49, '#e6b84a'); folk(p, 29, 52, '#7a5a2a', { arms: 'up' }); folk(p, 10, 53, '#a77bd8'); folk(p, 16, 53, '#d8504f'); },
    4: p => { [6, 12, 34].forEach((x, i) => p.rect(x, 50 + i * 2, 4, 12 - i * 2, '#9a90a8')); folk(p, 20, 52, '#7a5a2a', { arms: 'out' }); coinS(p, 20, 55); coinS(p, 20, 48); },
    5: p => { sky(p, '#2f3050'); p.rect(3, G, 38, CARD_H - 3 - G, '#e8eef8'); p.hline(3, G, 38, '#ffffff'); p.rect(28, 48, 10, 12, '#5a5068'); for (const [x, y, c] of [[30, 50, '#e07b7b'], [33, 50, '#f2d36b'], [30, 53, '#5aa0d8'], [33, 53, '#7ab060']]) p.rect(x, y, 2, 2, c); folk(p, 10, 53, '#6a6a7a', { dark: true }); folk(p, 17, 54, '#5a5a6a', { dark: true }); p.vline(16, 55, 7, '#8a5a3a'); for (let i = 0; i < 18; i++) { const x = 4 + (i * 13) % 36, y = 47 + (i * 5) % 14; if (x < 27 || x > 38) p.px(x, y, '#ffffff'); } },
    6: p => { folk(p, 20, 51, '#a77bd8', { arms: 'out' }); p.hline(15, 50, 5, GOLD); p.px(15, 51, GOLD); p.px(19, 51, GOLD); coinS(p, 24, 55); folk(p, 9, 56, '#8a8090', { dark: true, arms: 'up' }); folk(p, 31, 56, '#8a8090', { dark: true, arms: 'up' }); },
    7: p => { p.circle(30, 54, 6, '#3f7a3a'); for (const [x, y] of [[27, 51], [32, 52], [29, 56]]) coinS(p, x, y); folk(p, 13, 53, '#7a5a2a'); p.line(17, 52, 20, 61, '#8a5a3a'); },
    8: p => { p.rect(6, 58, 16, 4, '#8a5a3a'); p.vline(8, 58, 4, '#5a3a26'); p.vline(20, 58, 4, '#5a3a26'); coinS(p, 12, 55); folk(p, 24, 53, '#7a5a2a', { arms: 'out' }); p.line(21, 55, 17, 53, '#6a4330'); [30, 35].forEach(x => coinS(p, x, 50)); coinS(p, 33, 55); },
    9: p => { for (let x = 6; x < 40; x += 6) { p.vline(x, 48, 14, '#4f7a3a'); p.px(x + 1, 50, '#8a4ac8'); p.px(x - 1, 54, '#8a4ac8'); } folk(p, 20, 52, '#e0a03c', { arms: 'out', hair: '#c97a2a' }); p.rect(24, 50, 2, 2, '#8a5a3a'); p.px(25, 49, '#5a3a26'); },
    10: p => { p.rect(5, 47, 4, 15, '#b0a090'); p.rect(35, 47, 4, 15, '#b0a090'); p.hline(5, 47, 34, '#b0a090'); folk(p, 12, 53, '#a77bd8', { hair: '#efe3c8' }); folk(p, 20, 53, '#d8504f'); folk(p, 26, 55, '#5aa0d8'); p.rect(30, 58, 5, 3, '#c9a07a'); p.px(34, 57, '#c9a07a'); p.px(30, 61, '#8a5a3a'); },
  },
};
/** Court backdrops: each suit has its own landscape behind the figure. */
function courtBack(p, suit) {
  if (suit === 'wands') { hill(p, 10, 22, 8, '#c98a4a'); hill(p, 34, 18, 6, '#b8763a'); }
  else if (suit === 'cups') water(p, 54);
  else if (suit === 'swords') { cloud(p, 4, 20, '#eef2fa'); cloud(p, 31, 26, '#e1e6f2'); hill(p, 30, 24, 6, '#8a90a8'); }
  else { hill(p, 12, 26, 6, '#4f8a3a'); p.circle(35, 50, 4, '#3f7a3a'); p.vline(35, 53, 9, '#6a4330'); }
  grnd(p, GROUND[suit]);
}
function horse(p, x, y, c = '#8a5a3a') {
  const d = shade(c, -0.3);
  p.rect(x + 2, y, 14, 6, c); p.hline(x + 2, y, 14, shade(c, 0.2)); // body
  p.rect(x + 15, y - 5, 3, 7, c); p.rect(x + 16, y - 7, 5, 3, c); p.px(x + 20, y - 6, d); p.px(x + 17, y - 6, INK); // neck, head
  p.vline(x + 15, y - 7, 5, d); // mane
  for (const lx of [x + 3, x + 6, x + 12, x + 15]) p.vline(lx, y + 6, 5, d);
  p.vline(x + 1, y + 1, 5, d); // tail
}

/** Repaint the card border and header in case the art spilled over them. */
function restoreBorder(p, label, labelBg) {
  for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) if (x < 3 || x >= CARD_W - 3 || y < 3 || y >= CARD_H - 3) p.px(x, y, CREAM);
  p.rect(3, 3, CARD_W - 6, 8, labelBg); text(p, label, CARD_W / 2, 4, GOLD);
  p.frame(0, 0, CARD_W, CARD_H, INK);
  for (const [x, y] of [[0, 0], [CARD_W - 1, 0], [0, CARD_H - 1], [CARD_W - 1, CARD_H - 1]]) p.clear(x, y);
  p.px(1, 1, INK); p.px(CARD_W - 2, 1, INK); p.px(1, CARD_H - 2, INK); p.px(CARD_W - 2, CARD_H - 2, INK);
  p.frame(2, 2, CARD_W - 4, CARD_H - 4, shade(CREAM, -0.35));
}
function drawCard(p, card) {
  if (card.arcana === 'major') {
    frame(p, '#3b2f55', '#3b2f55', ROMAN(card.number));
    MAJOR_ART[card.id]?.(p);
    restoreBorder(p, ROMAN(card.number), '#3b2f55');
    p.frame(2, 11, CARD_W - 4, CARD_H - 13, INK);
    return;
  }
  const s = SUIT_STYLE[card.suit];
  const label = card.rank === 'ace' ? 'A' : card.rank === 'page' ? 'P' : card.rank === 'knight' ? 'KN' : card.rank === 'queen' ? 'Q' : card.rank === 'king' ? 'K' : card.rank;
  frame(p, s.bg, s.bg2, label, shade(s.acc, -0.35));
  if (COURT[card.rank]) {
    const av = { ...COURT[card.rank], ...SUIT_LOOK[card.suit] };
    if (av.cloak) av.cloak = SUIT_CLOTH[card.suit];
    courtBack(p, card.suit);
    if (card.rank === 'knight') {
      figure(p, 10, 16, av, 'side', 0);
      horse(p, 8, 42, { wands: '#a0603a', cups: '#9aa0b8', swords: '#5a5a6a', pentacles: '#5a3a26' }[card.suit]);
      symbol(p, card.suit, 32, 22);
    } else if (card.rank === 'page') {
      figure(p, 10, 28, av, 'down', 0);
      symbol(p, card.suit, 28, 30); p.px(27, 39, SKIN);
      symbol(p, card.suit, 5, 15);
    } else {
      // thrones differ: the queen's is rounded and soft, the king's tall and squared, both in suit colours
      const th = shade(s.acc, card.rank === 'king' ? -0.2 : 0.15);
      if (card.rank === 'king') { p.rect(9, 24, 26, 34, th); p.frame(9, 24, 26, 34, INK); p.rect(12, 21, 4, 4, th); p.rect(28, 21, 4, 4, th); }
      else { p.ellipse(22, 34, 13, 12, th); p.ring(22, 34, 13, INK); p.rect(9, 40, 26, 18, th); p.frame(9, 40, 26, 18, INK); }
      p.rect(10, 44, 24, 14, '#8f8aa0'); p.frame(10, 44, 24, 14, INK);
      figure(p, 12, 26, av, 'down', 'sit');
      symbol(p, card.suit, card.rank === 'king' ? 32 : 4, 47);
      symbol(p, card.suit, 18, 14);
    }
  } else {
    const n = card.rank === 'ace' ? 1 : Number(card.rank);
    if (n === 1) {
      p.circle(22, 40, 10, shade(s.bg, 0.3)); p.ring(22, 40, 10, s.acc);
      const L = new Pix(9, 12); symbol(L, card.suit, 1, 2); // big ace: 2x scale
      for (let y = 0; y < 12; y++) for (let x = 0; x < 9; x++) if (L.alpha(x, y)) { const i = (y * 9 + x) * 4; const hex = '#' + [L.d[i], L.d[i + 1], L.d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); p.rect(13 + x * 2, 28 + y * 2, 2, 2, hex); }
      for (let i = 0; i < 4; i++) star(p, 22 + Math.round(Math.cos(i * 1.57 + 0.78) * 15), 40 + Math.round(Math.sin(i * 1.57 + 0.78) * 15), '#ffffff');
    } else {
      const scene = SCENES[card.suit]?.[n];
      if (scene) { grnd(p, GROUND[card.suit]); scene(p, s); }
      for (const [fx, fy] of PIPS[n]) symbol(p, card.suit, Math.round(4 + fx * 30), Math.round(scene ? 14 + fy * 22 : 13 + fy * 44));
    }
  }
  p.frame(2, 11, CARD_W - 4, CARD_H - 13, INK);
}

export function cardSprite(id) {
  const card = CARD_BY_ID[id];
  if (!card) return cardBack();
  return sprite(`card|${id}`, CARD_W, CARD_H, p => drawCard(p, card));
}
export function cardBack() {
  return sprite('card|back', CARD_W, CARD_H, p => {
    p.rect(0, 0, CARD_W, CARD_H, '#3b2f55'); p.frame(0, 0, CARD_W, CARD_H, INK);
    for (const [x, y] of [[0, 0], [CARD_W - 1, 0], [0, CARD_H - 1], [CARD_W - 1, CARD_H - 1]]) p.clear(x, y);
    p.frame(3, 3, CARD_W - 6, CARD_H - 6, GOLD);
    for (let y = 6; y < CARD_H - 6; y += 6) for (let x = 6; x < CARD_W - 6; x += 6) p.px(x + (y % 12 ? 3 : 0), y, '#5e4a80');
    p.circle(22, 36, 9, GOLD); p.circle(25, 34, 8, '#3b2f55'); star(p, 15, 22, '#efe3c8', true); star(p, 30, 50, '#efe3c8', true); star(p, 13, 50, '#efe3c8');
  });
}

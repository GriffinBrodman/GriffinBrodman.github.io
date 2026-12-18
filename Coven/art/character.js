// Paper-doll character renderer. Sprite 20×32, feet bottom at y=30. dir: 'down'|'up'|'side' (side faces right).
// frame: 0..3 walk cycle (0/2 neutral), 'sit' for seated.
import { Pix, shade, sprite, OUTLINE } from '../engine/gfx.js';

export const CHAR_W = 20, CHAR_H = 32;
export const SKIN = ['#fde5d3', '#f5caa7', '#e4ad86', '#c78f66', '#a56e4b', '#7c4e35', '#583625'];
export const HAIR = ['#2e2433', '#5b3c2c', '#8b5733', '#b9562f', '#e1b15e', '#efe3c4', '#b8b4c9', '#ad86dc', '#5bb09f', '#e07ba1'];
export const EYE = ['#3b2a20', '#3f73c9', '#3f8f52', '#8a5a2b', '#7552c0', '#bf4d68'];

// Clothing looks, keyed by catalog id.
export const CLOTHES = {
  top_tunic: { c: '#e7d8b9', sleeves: 'long', trim: '#a88f68' },
  top_sweater: { c: '#b4536a', sleeves: 'long', pattern: 'knit' },
  top_fairisle: { c: '#2f5a8a', sleeves: 'long', pattern: 'snow', trim: '#f0ebe0' },
  top_vest: { c: '#f0ebe0', sleeves: 'long', vest: '#3d6a49' },
  top_blouse: { c: '#f6f1fa', sleeves: 'puff', collar: '#b48fd0' },
  bottom_skirt: { c: '#4b3f6e', type: 'skirt' },
  bottom_trousers: { c: '#5d4a3b', type: 'trousers' },
  bottom_shorts: { c: '#6c8b5b', type: 'shorts' },
  outfit_robe: { c: '#2e3271', type: 'robe', pattern: 'stars', accent: '#f2d36b', sleeves: 'long' },
  outfit_dress: { c: '#c6a3d8', type: 'dress', accent: '#86659f', sleeves: 'puff' },
  outfit_overalls: { c: '#5b7db0', type: 'overalls', shirt: '#e8c36a', sleeves: 'short' },
  outfit_priestess: { c: '#e9eef7', type: 'robe', accent: '#4f7fd0', pattern: 'trim', sleeves: 'long' },
  shoes_boots: { c: '#4a3326', tall: true },
  shoes_slippers: { c: '#d98aa1' },
  shoes_mary: { c: '#2e2433', strap: true },
  hat_witch: { c: '#3b2f55', band: '#b4536a' },
  hat_star: { c: '#252a62', band: '#f2d36b', stars: true },
  hat_beret: { c: '#b4323d' },
  hat_beanie: { c: '#3f6e9a', band: '#f0ebe0', pom: '#f0ebe0' },
  hat_flowers: { c: '#5e9a4a' },
  hat_hood: { c: '#6b4a7b' },
  hat_crown: { c: '#f2c14e' },
  acc_glasses: { c: '#b98a3e' },
  acc_scarf: { c: '#d8704d' },
  acc_moon_pin: { c: '#f3e7b1' },
  acc_shawl: { c: '#d9c6a3' },
  cloak_green: { c: '#4e6b3a' },
  cloak_plum: { c: '#6c3a5f' },
  cloak_night: { c: '#20245a', stars: true },
};

const BLUSH = '#f09a9a';

function legsAndShoes(p, av, dir, frame, skin) {
  const sit = frame === 'sit';
  const outfit = av.outfit && CLOTHES[av.outfit];
  const bottom = av.bottom && CLOTHES[av.bottom];
  const shoe = av.shoes && CLOTHES[av.shoes];
  const legC = bottom?.type === 'trousers' ? bottom.c : outfit?.type === 'overalls' ? outfit.c : skin;
  // leg positions
  let legs;
  if (dir === 'side') {
    const st = sit ? 0 : frame === 1 ? 1 : frame === 3 ? -1 : 0;
    legs = [{ x: 8 - st, lift: 0 }, { x: 10 + st, lift: 0 }];
  } else {
    legs = [{ x: 7, lift: frame === 1 ? 1 : 0 }, { x: 11, lift: frame === 3 ? 1 : 0 }];
  }
  if (sit) {
    // seated: legs short, feet forward
    for (const l of legs) {
      p.rect(l.x, 23, 2, 3, legC); p.px(l.x + 1, 23, shade(legC, -0.2));
      if (shoe) p.rect(l.x, 26, 2, 1, shoe.c); else p.rect(l.x, 26, 2, 1, skin);
    }
    return;
  }
  for (const l of legs) {
    const top = 23, bot = 28 - l.lift;
    p.rect(l.x, top, 2, bot - top + 1, legC);
    p.vline(l.x + 1, top, bot - top + 1, shade(legC, -0.18));
    if (bottom?.type === 'shorts') p.rect(l.x, 25, 2, bot - 24, skin);
    const sy = 29 - l.lift;
    if (shoe) {
      const tall = shoe.tall ? 2 : 0;
      const sx = dir === 'side' ? l.x : l.x - (l.x < 10 ? 1 : 0);
      const sw = dir === 'side' ? 3 : 3;
      p.rect(sx, sy - tall, sw, 2 + tall, shoe.c);
      p.hline(sx, sy - tall, sw, shade(shoe.c, 0.25));
      if (shoe.strap) p.hline(sx, sy, sw, shade(shoe.c, 0.5));
    } else {
      p.rect(l.x, sy, 2, 2, shade(skin, -0.1));
    }
  }
}

function torso(p, av, dir, frame, skin, bob) {
  const outfit = av.outfit && CLOTHES[av.outfit];
  const top = av.top && CLOTHES[av.top];
  const look = outfit || top || { c: skin, sleeves: 'none' };
  const y0 = 17 + bob;
  const tx = dir === 'side' ? 7 : 6, tw = dir === 'side' ? 6 : 8;
  // skirt / robe / dress lower body (drawn before torso so torso overlaps)
  const bottom = av.bottom && CLOTHES[av.bottom];
  const lower = outfit && outfit.type !== 'overalls' ? outfit : bottom?.type === 'skirt' ? bottom : null;
  if (lower) {
    const long = lower.type === 'robe' || lower.type === 'skirt';
    const yb = frame === 'sit' ? 25 : long ? 28 : 25;
    for (let y = 22 + bob; y <= yb; y++) {
      const spread = Math.min(2, Math.floor((y - 22 - bob) / 2) + (dir === 'side' ? 0 : 1));
      const x0 = tx - spread + (dir === 'side' ? 0 : 0), w = tw + spread * 2;
      p.hline(x0, y, w, lower.c);
      p.px(x0 + w - 1, y, shade(lower.c, -0.25));
      if (dir !== 'side' && (y - bob) % 2 === 0) p.px(x0 + (w >> 1), y, shade(lower.c, -0.12));
    }
    p.hline(tx - 2 + (dir === 'side' ? 1 : 0), yb, tw + 4 - (dir === 'side' ? 2 : 0), shade(lower.c, -0.3));
    if (lower.accent && lower.type !== 'robe') p.hline(tx - 1, yb - 1, tw + 2, lower.accent);
    if (lower.pattern === 'stars') for (const [sx, sy] of [[tx, 24], [tx + 5, 26], [tx + 2, 27]]) p.px(sx, sy + bob, lower.accent);
    if (lower.pattern === 'trim') p.hline(tx - 2, yb - 1, tw + 4, lower.accent);
  }
  // torso
  const tc = outfit?.type === 'overalls' ? outfit.shirt : look.c;
  p.rect(tx, y0, tw, 6, tc);
  p.hline(tx, y0, tw, shade(tc, 0.18));
  p.vline(tx + tw - 1, y0, 6, shade(tc, -0.22));
  if (look.pattern === 'snow') for (let x = tx + 1; x < tx + tw - 1; x += 3) { p.px(x, y0 + 2, '#f0ebe0'); p.px(x + 1, y0 + 3, '#f0ebe0'); p.px(x, y0 + 4, '#f0ebe0'); }
  if (look.pattern === 'knit') for (let y = y0 + 1; y < y0 + 6; y += 2) for (let x = tx; x < tx + tw; x += 2) p.px(x + ((y >> 1) & 1), y, shade(tc, -0.12));
  if (look.trim) p.hline(tx, y0 + 5, tw, look.trim);
  if (top?.vest && !outfit) {
    if (dir === 'up') p.rect(tx, y0, tw, 6, top.vest);
    else if (dir === 'down') { p.rect(tx, y0, 3, 6, top.vest); p.rect(tx + tw - 3, y0, 3, 6, top.vest); p.px(tx + 1, y0 + 3, '#e8c36a'); }
    else p.rect(tx, y0, 4, 6, top.vest);
  }
  if (top?.collar && dir === 'down' && !outfit) { p.px(tx + 2, y0, top.collar); p.px(tx + tw - 3, y0, top.collar); p.hline(tx + 3, y0, 2, top.collar); }
  if (outfit?.type === 'overalls') {
    const oc = outfit.c;
    p.rect(tx + 1, y0 + 2, tw - 2, 4, oc);
    if (dir !== 'side') { p.vline(tx + 1, y0, 2, oc); p.vline(tx + tw - 2, y0, 2, oc); p.px(tx + 1, y0 + 2, '#e8c36a'); p.px(tx + tw - 2, y0 + 2, '#e8c36a'); }
    p.hline(tx, y0 + 5, tw, shade(oc, -0.2));
  }
  if (outfit?.type === 'robe' && dir === 'down') { p.vline(tx + (tw >> 1) - 1, y0 + 1, 5, shade(outfit.c, -0.25)); if (outfit.accent) p.hline(tx + 2, y0, tw - 4, outfit.accent); }
  if (outfit?.type === 'dress' && dir === 'down') { p.hline(tx, y0 + 4, tw, outfit.accent); }
  return { y0, tx, tw, look };
}

function arms(p, dir, frame, skin, look, bob) {
  const y0 = 17 + bob;
  const sleeve = look.sleeves === 'none' ? skin : look.c;
  const len = look.sleeves === 'short' ? 2 : look.sleeves === 'puff' ? 2 : 5;
  const drawArm = (x, yo) => {
    p.rect(x, y0 + yo, 2, 6, skin);
    p.rect(x, y0 + yo, 2, len, sleeve);
    if (look.sleeves === 'puff') { p.rect(x - (x < 10 ? 1 : 0), y0 + yo, 3, 2, sleeve); p.hline(x - (x < 10 ? 1 : 0), y0 + yo + 1, 3, shade(sleeve, -0.15)); }
    p.vline(x + 1, y0 + yo, len, shade(sleeve, -0.2));
    p.rect(x, y0 + yo + 5, 2, 1, shade(skin, -0.08));
  };
  if (frame === 'sit') { if (dir === 'side') drawArm(9, 0); else { drawArm(4, 0); drawArm(14, 0); } return; }
  if (dir === 'side') {
    const sw = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    drawArm(9 + sw, 0);
  } else {
    drawArm(4, frame === 3 ? 1 : 0);
    drawArm(14, frame === 1 ? 1 : 0);
  }
}

function head(p, av, dir, skin, bob) {
  const y = 8 + bob;
  // rounded head 10×9 at x5
  p.rect(5, y + 1, 10, 7, skin);
  p.hline(6, y, 8, skin);
  p.hline(6, y + 8, 8, skin);
  p.hline(6, y + 8, 8, shade(skin, -0.15));
  p.vline(14, y + 2, 5, shade(skin, -0.1));
  if (dir === 'up') return;
  const ec = EYE[av.eyeColor] || EYE[0];
  const eyes = dir === 'side' ? [12] : [7, 12];
  for (const ex of eyes) {
    const x = ex, ey = y + 4;
    switch (av.eyes) {
      case 'sleepy': p.hline(x - (dir === 'side' ? 0 : 0), ey + 1, 2, OUTLINE); break;
      case 'bright': p.rect(x, ey, 1, 2, OUTLINE); p.px(x, ey + 1, ec); p.px(x + (ex < 10 ? 1 : -1), ey, '#ffffff'); p.px(x + (ex < 10 ? 1 : -1), ey + 1, ec); break;
      case 'lashes': p.rect(x, ey, 1, 2, OUTLINE); p.px(x, ey + 1, ec); p.px(x + (ex < 10 ? -1 : 1), ey - 1, OUTLINE); break;
      default: p.rect(x, ey, 1, 2, OUTLINE); p.px(x, ey + 1, ec);
    }
  }
  if (dir === 'down') { p.px(6, y + 6, BLUSH); p.px(13, y + 6, BLUSH); p.px(9, y + 7, shade(skin, -0.35)); p.px(10, y + 7, shade(skin, -0.35)); }
  else { p.px(13, y + 6, BLUSH); p.px(14, y + 5, skin); p.px(14, y + 7, shade(skin, -0.35)); }
}

// Hair: back layer (behind body) and front layer (over head).
function hair(p, av, dir, layer, bob) {
  const c = HAIR[av.hairColor] ?? HAIR[0], d = shade(c, -0.3), l = shade(c, 0.3);
  const y = 8 + bob, st = av.hair;
  const longish = ['long', 'wavy', 'braids'].includes(st);
  if (layer === 'back') {
    if (dir === 'up') return; // drawn as front for up (covers everything)
    if (longish || st === 'bob' || st === 'curly') {
      const bot = st === 'bob' ? y + 8 : st === 'curly' ? y + 9 : y + 13;
      if (dir === 'down') { p.rect(4, y + 2, 12, bot - y - 1, d); }
      else { p.rect(4, y + 2, 7, bot - y - 1, d); }
    }
    if (st === 'twintails') { const tx = dir === 'side' ? [3] : [2, 16]; for (const x of tx) { p.rect(x, y + 3, 2, 9, c); p.vline(x + 1, y + 3, 9, d); p.px(x, y + 12, d); } }
    if (st === 'bun' && dir !== 'down') { p.circle(dir === 'side' ? 6 : 10, y - 1, 2, c); }
    return;
  }
  // front layer
  const cap = (x0, w, rows) => { for (let r = 0; r < rows; r++) p.hline(x0 + (r === 0 ? 1 : 0), y - 1 + r, w - (r === 0 ? 2 : 0), r === 0 ? l : c); };
  if (st === 'shaved') { p.hline(6, y, 8, d); p.hline(5, y + 1, 10, d); if (dir === 'side') p.rect(5, y + 1, 3, 4, d); return; }
  if (st === 'mohawk') { p.rect(8, y - 4, 4, 6, c); p.hline(8, y - 4, 4, l); p.hline(5, y + 1, 10, d); if (dir === 'side') p.rect(5, y + 1, 3, 3, d); return; }
  if (dir === 'up') {
    p.rect(4, y, 12, 9, c); p.hline(6, y - 1, 8, l); p.hline(5, y, 10, l);
    if (longish) { p.rect(4, y + 8, 12, st === 'braids' ? 3 : 7, c); p.vline(9, y + 3, longish ? 12 : 6, d); }
    else if (st === 'bob' || st === 'curly') p.rect(4, y + 8, 12, 1, d);
    if (st === 'braids') { p.rect(5, y + 10, 2, 7, c); p.rect(13, y + 10, 2, 7, c); }
    if (st === 'bun') { p.circle(10, y - 2, 2, c); p.px(9, y - 3, l); }
    if (st === 'curly') for (let i = 0; i < 6; i++) p.px(5 + i * 2, y + 2 + (i % 2) * 3, d);
    return;
  }
  if (dir === 'down') {
    cap(5, 10, 3);
    p.rect(4, y + 1, 2, st === 'pixie' ? 3 : 6, c); p.rect(14, y + 1, 2, st === 'pixie' ? 3 : 6, c);
    // fringe
    const fringe = { bob: [6, 7, 8, 11, 12, 13], long: [6, 7, 12, 13], wavy: [6, 7, 8, 12, 13], pixie: [6, 8, 9, 11, 13], braids: [6, 7, 12, 13], curly: [6, 7, 8, 9, 10, 11, 12, 13], bun: [6, 7, 12, 13], twintails: [6, 7, 8, 11, 12, 13] }[st] || [];
    for (const fx of fringe) p.px(fx, y + 2, c);
    p.hline(6, y + 1, 8, c);
    if (longish) { p.rect(3, y + 4, 2, 9, c); p.rect(15, y + 4, 2, 9, c); p.vline(4, y + 4, 9, d); p.vline(15, y + 4, 9, d); }
    if (st === 'wavy') for (let j = 0; j < 9; j += 2) { p.px(2, y + 5 + j, c); p.px(17, y + 6 + j, c); }
    if (st === 'braids') { for (const bx of [3, 15]) { p.rect(bx, y + 13, 2, 3, c); p.hline(bx, y + 13, 2, '#e07ba1'); } }
    if (st === 'curly') { p.rect(3, y - 1, 14, 3, c); for (let i = 0; i < 7; i++) p.px(3 + i * 2, y - 1, l); p.rect(3, y + 2, 2, 6, c); p.rect(15, y + 2, 2, 6, c); }
    if (st === 'bun') { p.circle(10, y - 2, 2, c); p.px(9, y - 3, l); }
    p.px(6, y, l); p.px(7, y, l);
    return;
  }
  // side (facing right): hair covers back/left of head
  cap(5, 10, 3);
  p.rect(5, y + 1, 5, st === 'pixie' ? 4 : 6, c);
  p.px(13, y + 2, c); p.px(12, y + 2, c);
  if (longish) { p.rect(4, y + 3, 5, 11, c); p.vline(5, y + 4, 9, d); }
  if (st === 'bob') p.rect(4, y + 3, 5, 6, c);
  if (st === 'curly') { p.rect(3, y - 1, 11, 3, c); p.rect(3, y + 2, 7, 8, c); for (let i = 0; i < 5; i++) p.px(3 + i * 2, y - 1, l); p.px(4, y + 5, d); p.px(6, y + 8, d); }
  if (st === 'bun') { p.circle(6, y - 1, 2, c); p.px(5, y - 2, l); }
  if (st === 'braids') { p.rect(5, y + 13, 2, 3, c); p.hline(5, y + 13, 2, '#e07ba1'); }
  p.px(7, y, l); p.px(8, y, l);
}

function hat(p, av, dir, bob) {
  const h = av.hat && CLOTHES[av.hat];
  if (!h) return;
  const y = 8 + bob, c = h.c, d = shade(c, -0.3), l = shade(c, 0.25);
  switch (av.hat) {
    case 'hat_witch': case 'hat_star': {
      // brim
      p.rect(2, y, 16, 2, c); p.hline(2, y + 1, 16, d); p.hline(3, y, 14, l);
      // cone (leans back)
      const lean = dir === 'side' ? -1 : 0;
      p.rect(6, y - 2, 8, 2, c); p.rect(7 + lean, y - 4, 6, 2, c); p.rect(8 + lean * 2, y - 6, 4, 2, c); p.rect(9 + lean * 2, y - 8, 3, 2, c);
      p.px(12 + lean * 3, y - 8, c); p.px(13 + lean * 3, y - 7, c);
      p.vline(13, y - 2, 2, d); p.vline(12 + lean, y - 4, 2, d);
      p.hline(6, y - 1, 8, h.band);
      if (h.stars) { p.px(8, y - 3, h.band); p.px(10, y - 6, h.band); p.px(11, y - 3, '#ffffff'); }
      break;
    }
    case 'hat_beanie':
      p.rect(4, y - 2, 12, 4, c); p.hline(5, y - 3, 10, c); p.hline(6, y - 4, 8, c); p.hline(6, y - 3, 5, l);
      p.hline(4, y + 1, 12, h.band); p.hline(4, y, 12, shade(h.band, -0.1));
      p.rect(9, y - 7, 3, 3, h.pom); p.px(9, y - 7, shade(h.pom, -0.15));
      break;
    case 'hat_beret':
      p.rect(4, y - 1, 12, 3, c); p.hline(5, y - 2, 9, c); p.hline(5, y - 2, 6, l); p.px(10, y - 3, d);
      p.hline(4, y + 1, 12, d); break;
    case 'hat_flowers':
      p.hline(4, y + 1, 12, c);
      for (const [fx, fc] of [[5, '#f2a0c0'], [8, '#f2e36b'], [11, '#f2f0f8'], [14, '#b48fd0']]) { p.px(fx, y, fc); p.px(fx - 1, y + 1, fc); p.px(fx + 1, y + 1, fc); p.px(fx, y + 1, '#f2c14e'); }
      break;
    case 'hat_hood':
      if (dir === 'up') { p.rect(4, y - 1, 12, 12, c); p.vline(9, y, 10, d); }
      else if (dir === 'down') { p.rect(4, y - 1, 12, 3, c); p.rect(3, y + 1, 2, 9, c); p.rect(15, y + 1, 2, 9, c); p.hline(5, y - 1, 10, l); p.hline(5, y + 2, 10, d); }
      else { p.rect(4, y - 1, 9, 3, c); p.rect(3, y + 1, 6, 9, c); p.hline(5, y - 1, 7, l); }
      break;
    case 'hat_crown':
      p.hline(5, y, 10, c); p.hline(5, y + 1, 10, d);
      for (const cx of [5, 8, 11, 14]) { p.px(cx, y - 1, c); p.px(cx, y - 2, l); }
      p.px(9, y, '#e0475a'); p.px(10, y, '#e0475a'); break;
  }
}

function cloak(p, av, dir, layer, bob) {
  const k = av.cloak && CLOTHES[av.cloak];
  if (!k) return;
  const c = k.c, d = shade(c, -0.3), y0 = 17 + bob;
  if (layer === 'back') {
    if (dir === 'up') return;
    if (dir === 'down') { p.rect(3, y0, 14, 11, d); }
    else { p.rect(4, y0, 5, 11, c); p.vline(4, y0, 11, d); }
    return;
  }
  if (dir === 'up') {
    p.rect(3, y0 - 1, 14, 12, c); p.vline(6, y0 + 2, 9, d); p.vline(13, y0 + 2, 9, d); p.hline(3, y0 + 10, 14, d);
    if (k.stars) { p.px(8, y0 + 4, '#f2d36b'); p.px(12, y0 + 7, '#f2d36b'); p.px(5, y0 + 8, '#ffffff'); }
  } else if (dir === 'down') {
    p.rect(4, y0, 2, 10, c); p.rect(14, y0, 2, 10, c); p.hline(5, y0, 10, c); p.px(9, y0 + 1, '#f2d36b'); p.px(10, y0 + 1, '#f2d36b');
  } else { p.rect(6, y0, 2, 10, c); p.hline(6, y0, 6, c); }
}

function accessory(p, av, dir, bob) {
  const a = av.acc && CLOTHES[av.acc];
  if (!a) return;
  const y = 8 + bob;
  switch (av.acc) {
    case 'acc_glasses':
      if (dir === 'down') { p.frame(6, y + 3, 3, 4, a.c); p.frame(11, y + 3, 3, 4, a.c); p.hline(9, y + 4, 2, a.c); }
      else if (dir === 'side') { p.frame(11, y + 3, 3, 4, a.c); p.hline(8, y + 4, 3, a.c); }
      break;
    case 'acc_scarf':
      p.hline(5, y + 8, 10, a.c); p.hline(5, y + 9, 10, shade(a.c, -0.2));
      if (dir === 'down') { p.rect(11, y + 10, 2, 4, a.c); p.hline(11, y + 13, 2, shade(a.c, 0.3)); }
      if (dir === 'side') p.rect(5, y + 10, 2, 3, a.c);
      break;
    case 'acc_moon_pin':
      if (dir === 'down') { p.px(9, y + 9, '#c9a04a'); p.px(10, y + 9, '#c9a04a'); p.px(9, y + 10, a.c); p.px(10, y + 11, a.c); p.px(9, y + 11, a.c); }
      break;
    case 'acc_shawl':
      if (dir === 'up') { p.rect(5, y + 9, 10, 4, a.c); p.px(9, y + 13, a.c); p.px(10, y + 13, a.c); }
      else { p.rect(4, y + 9, 12, 2, a.c); p.hline(5, y + 11, 10, shade(a.c, -0.15)); if (dir === 'down') { p.px(9, y + 12, a.c); p.px(10, y + 12, a.c); } }
      for (let x = 5; x < 15; x += 2) p.px(x, y + 9, shade(a.c, 0.2));
      break;
  }
}

export function drawCharacter(p, av, dir = 'down', frame = 0) {
  const skin = SKIN[av.skin] ?? SKIN[2];
  const bob = frame === 1 || frame === 3 ? -1 : frame === 'sit' ? 2 : 0;
  // build on a layer, then outline once
  const L = new Pix(CHAR_W, CHAR_H);
  cloak(L, av, dir, 'back', bob);
  hair(L, av, dir, 'back', bob);
  legsAndShoes(L, av, dir, frame, skin);
  const t = torso(L, av, dir, frame, skin, bob);
  if (dir === 'up') { cloak(L, av, dir, 'front', bob); }
  arms(L, dir, frame, skin, t.look, bob);
  head(L, av, dir, skin, bob);
  hair(L, av, dir, 'front', bob);
  accessory(L, av, dir, bob);
  if (dir !== 'up') cloak(L, av, dir, 'front', bob);
  hat(L, av, dir, bob);
  L.outline(OUTLINE);
  p.stamp(L, 0, 0);
}

export function avatarKey(av) {
  return ['skin', 'hair', 'hairColor', 'eyes', 'eyeColor', 'hat', 'top', 'bottom', 'outfit', 'shoes', 'acc', 'cloak'].map(k => av[k] ?? '').join(',');
}

/** Cached canvas for an avatar pose. */
export function characterSprite(av, dir, frame) {
  return sprite(`char|${avatarKey(av)}|${dir}|${frame}`, CHAR_W, CHAR_H, p => drawCharacter(p, av, dir, frame));
}

// Pixel painter + colour helpers. All art in the game is drawn by code through this (see client/art/).

const rgbaCache = new Map();
export function rgba(hex) {
  let v = rgbaCache.get(hex);
  if (v) return v;
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map(c => c + c).join('');
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255;
  v = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a];
  rgbaCache.set(hex, v);
  return v;
}
const toHex = (r, g, b) => '#' + [r, g, b].map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
/** Hue-shifted shading: t<0 darker and toward violet, t>0 lighter and toward warm yellow. */
const shadeCache = new Map();
export function shade(hex, t) {
  const key = hex + t;
  let v = shadeCache.get(key);
  if (v) return v;
  const [r, g, b] = rgba(hex);
  let [h, s, l] = rgbToHsl(r, g, b);
  const target = t < 0 ? 265 : 50;
  let dh = ((target - h + 540) % 360) - 180;
  h += dh * Math.min(1, Math.abs(t)) * 0.35;
  l = Math.max(0, Math.min(1, l + t * 0.5 * (t < 0 ? l : 1 - l) * 1.6));
  s = Math.max(0, Math.min(1, s * (t < 0 ? 1 + Math.abs(t) * 0.2 : 1 - t * 0.15)));
  v = toHex(...hslToRgb(h, s, l));
  shadeCache.set(key, v);
  return v;
}
export function mix(a, b, t) {
  const [r1, g1, b1] = rgba(a), [r2, g2, b2] = rgba(b);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export const OUTLINE = '#2a1d33';

/** Seeded RNG (mulberry32). */
export function rng(seed) {
  let a = typeof seed === 'string' ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0, 1779033703) : seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export function makeCanvas(w, h) {
  const c = typeof OffscreenCanvas !== 'undefined' && !globalThis.__noOffscreen ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  return c;
}

/** Direct pixel painter over an ImageData buffer. */
export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  px(x, y, c) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return;
    const [r, g, b, a] = rgba(c), i = (y * this.w + x) * 4;
    if (a === 255) { this.d[i] = r; this.d[i + 1] = g; this.d[i + 2] = b; this.d[i + 3] = 255; return; }
    const sa = a / 255, da = this.d[i + 3] / 255, oa = sa + da * (1 - sa);
    if (!oa) return;
    this.d[i] = (r * sa + this.d[i] * da * (1 - sa)) / oa; this.d[i + 1] = (g * sa + this.d[i + 1] * da * (1 - sa)) / oa;
    this.d[i + 2] = (b * sa + this.d[i + 2] * da * (1 - sa)) / oa; this.d[i + 3] = oa * 255;
  }
  alpha(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[(y * this.w + x) * 4 + 3]; }
  clear(x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[(y * this.w + x) * 4 + 3] = 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); }
  hline(x, y, w, c) { this.rect(x, y, w, 1, c); }
  vline(x, y, h, c) { this.rect(x, y, 1, h, c); }
  /** Filled box with outline, highlight top-left, shadow bottom-right. */
  box(x, y, w, h, base, { outline = OUTLINE, light = true } = {}) {
    this.rect(x, y, w, h, base);
    if (light) { this.hline(x + 1, y + 1, w - 2, shade(base, 0.25)); this.hline(x + 1, y + h - 2, w - 2, shade(base, -0.25)); this.vline(x + w - 2, y + 1, h - 2, shade(base, -0.15)); }
    if (outline) this.frame(x, y, w, h, outline);
  }
  frame(x, y, w, h, c) { this.hline(x, y, w, c); this.hline(x, y + h - 1, w, c); this.vline(x, y, h, c); this.vline(x + w - 1, y, h, c); }
  /** Rounded frame (corners cut). */
  rbox(x, y, w, h, base, outline = OUTLINE) {
    this.rect(x + 1, y + 1, w - 2, h - 2, base);
    this.hline(x + 1, y, w - 2, outline); this.hline(x + 1, y + h - 1, w - 2, outline);
    this.vline(x, y + 1, h - 2, outline); this.vline(x + w - 1, y + 1, h - 2, outline);
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++)
      if ((x * x) / ((rx + 0.5) ** 2) + (y * y) / ((ry + 0.5) ** 2) <= 1) this.px(cx + x, cy + y, c);
  }
  circle(cx, cy, r, c) { this.ellipse(cx, cy, r, r, c); }
  ring(cx, cy, r, c) {
    for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d <= r + 0.5 && d > r - 0.5) this.px(cx + x, cy + y, c);
    }
  }
  line(x0, y0, x1, y1, c) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) { this.px(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  }
  /** Draw a string pixel map: rows of chars, '.' transparent, others via palette. */
  map(x, y, rows, pal, flip = false) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.' && ch !== ' ') this.px(flip ? x + row.length - 1 - i : x + i, y + j, pal[ch]); }));
  }
  /** 1px outline around all opaque pixels (4-neighbour). */
  outline(c = OUTLINE) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.alpha(x, y) > 0) continue;
      if (this.alpha(x - 1, y) > 128 || this.alpha(x + 1, y) > 128 || this.alpha(x, y - 1) > 128 || this.alpha(x, y + 1) > 128) add.push(x, y);
    }
    for (let i = 0; i < add.length; i += 2) this.px(add[i], add[i + 1], c);
    return this;
  }
  stamp(other, ox, oy, flip = false) {
    for (let y = 0; y < other.h; y++) for (let x = 0; x < other.w; x++) {
      const i = (y * other.w + x) * 4;
      if (!other.d[i + 3]) continue;
      const hex = toHex(other.d[i], other.d[i + 1], other.d[i + 2]) + other.d[i + 3].toString(16).padStart(2, '0');
      this.px(flip ? ox + other.w - 1 - x : ox + x, oy + y, hex);
    }
  }
  canvas() {
    const c = makeCanvas(this.w, this.h);
    c.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    return c;
  }
}

/** Sprite cache: key -> canvas, built lazily by fn(Pix) */
const cache = new Map();
export function sprite(key, w, h, draw) {
  let c = cache.get(key);
  if (!c) { const p = new Pix(w, h); draw(p); c = p.canvas(); c.w = w; c.h = h; cache.set(key, c); }
  return c;
}
export function flipped(key, src) {
  return sprite(key + '|flip', src.width, src.height, p => {
    const tmp = src.getContext('2d').getImageData(0, 0, src.width, src.height);
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
      const i = (y * src.width + x) * 4, j = (y * src.width + (src.width - 1 - x)) * 4;
      p.d.set(tmp.data.subarray(i, i + 4), j);
    }
  });
}
export function clearSpriteCache(prefix) { for (const k of cache.keys()) if (!prefix || k.startsWith(prefix)) cache.delete(k); }

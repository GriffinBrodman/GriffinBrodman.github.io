// A location brought to life: tiles, items, actors, collision, pathfinding, picking and lighting.
// Pure canvas; no DOM. Coordinates: floor px (fx, fy) with (0,0) at the floor's top-left corner.
import { itemSprite, tileSprite, ART, ANIMATED, TILES } from '../art/furniture.js';
import { characterSprite, CHAR_W, CHAR_H } from '../art/character.js';
import { petSprite } from '../art/pets.js';
import { ITEM_BY_ID } from '../shared/catalog.js';
import { OUTLINE, Pix, sprite, shade, rng } from '../engine/gfx.js';
import { updateCritters, drawCritter, critterFlying, critterGlows } from './critters.js';

export const VIEW_W = 384, VIEW_H = 216, T = 16;

export class Scene {
  constructor(id, loc, { night = false } = {}) {
    this.id = id; this.loc = loc; this.night = night;
    this.W = loc.W; this.H = loc.H; this.wallH = loc.wallH;
    const side = loc.sideWalls ? 6 : 0;
    this.pw = loc.W * T; this.ph = (loc.wallH + loc.H) * T;
    this.side = side;
    this.layout(VIEW_W, VIEW_H);
    this.actors = [];
    this.ghost = null;     // decorate mode preview { id, x, y, valid, flip }
    this.highlight = null; // item ref to outline
    this.editing = false;  // decorate mode: show grid
    this.time = 0;
    this.particles = [];
    this.critters = []; this.critterT = 1;
    this.ambientT = 0;
    this.rebuild();
  }

  /** Size of the content box in px (room + frame), used to pick the display scale. */
  contentSize() { return { w: this.pw + (this.side ? 14 : 0) + 8, h: this.ph + (this.loc.outdoor ? 10 : 12) + 6 }; }
  /** Centre the location inside a view of w×h px, leaving top/bottom reserves for the HUD. */
  layout(w, h, top = 0, bottom = 0) {
    const dx = this.ox, dy = this.oy;
    this.viewW = w; this.viewH = h;
    this.ox = Math.floor((w - this.pw) / 2);
    const avail = h - top - bottom;
    this.oy = top + Math.max(this.loc.outdoor ? 10 : 6, Math.floor((avail - this.ph - (this.side ? 6 : 0)) / 2) + (this.loc.outdoor ? 6 : 3));
    this.floorTop = this.oy + this.loc.wallH * T;
    if (dx != null && this.particles) for (const p of this.particles) { p.x += this.ox - dx; p.y += this.oy - dy; }
  }

  /** Horizontal camera: when the location is wider than the view, keep the target near the centre. */
  follow(a, snap = false) {
    if (!a || !this.viewW) return;
    const pad = (this.side ? 7 : 0) + 4;
    let want;
    if (this.pw + pad * 2 <= this.viewW) want = Math.floor((this.viewW - this.pw) / 2);
    else want = Math.max(this.viewW - this.pw - pad, Math.min(pad, Math.round(this.viewW / 2 - a.fx)));
    const nx = snap ? want : Math.round(this.ox + (want - this.ox) * 0.12);
    const d = nx - this.ox;
    if (!d) return;
    this.ox = nx;
    for (const p of this.particles) p.x += d;
  }

  rebuild() {
    this.blocked = new Uint8Array(this.W * this.H);
    this.seats = [];
    this.items = this.loc.items.map((p, i) => {
      const meta = ITEM_BY_ID[p.id] || {};
      const art = ART[p.id];
      const w = meta.w ?? Math.max(1, Math.round((art?.w || 16) / T)), h = meta.h ?? (art?.rug ? Math.round(art.h / T) : 1);
      const isWall = p.wall || meta.kind === 'wall';
      const isRug = meta.kind === 'rug' || art?.rug;
      return { ...p, idx: i, w, h, wall: isWall, rug: isRug, seat: p.seat ?? meta.seat, light: meta.light ?? (['lamppost', 'fireplace', 'lamp_moon', 'candles_cluster'].includes(p.id) ? '#ffcf6e' : null) };
    });
    for (const it of this.items) {
      if (it.wall || it.rug) continue;
      for (let dx = 0; dx < it.w; dx++) for (let dy = 0; dy < it.h; dy++) this.setBlocked(it.x + dx, it.y + dy, 1);
      if (it.seat) this.seats.push(it);
    }
    for (const e of this.loc.exits || []) this.setBlocked(e.x, e.y, 0);
  }
  setBlocked(x, y, v) { if (x >= 0 && y >= 0 && x < this.W && y < this.H) this.blocked[y * this.W + x] = v; }
  isBlocked(tx, ty) { return tx < 0 || ty < 0 || tx >= this.W || ty >= this.H || this.blocked[ty * this.W + tx] === 1; }
  walkable(fx, fy) {
    const r = 3;
    for (const [dx, dy] of [[-r, -1], [r, -1], [-r, 1], [r, 1]]) if (this.isBlocked(Math.floor((fx + dx) / T), Math.floor((fy + dy) / T))) return false;
    return true;
  }
  exitAt(tx, ty) { return (this.loc.exits || []).find(e => e.x === tx && e.y === ty); }
  randomFreeTile(R = Math.random) {
    for (let i = 0; i < 200; i++) {
      const x = R() * this.W | 0, y = R() * this.H | 0;
      if (!this.isBlocked(x, y) && !this.exitAt(x, y)) return { x, y };
    }
    return { x: 0, y: 0 };
  }
  nearestFree(tx, ty) {
    let best = null, bd = 1e9;
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) {
      if (this.isBlocked(x, y) || this.exitAt(x, y)) continue;
      const d = (x - tx) ** 2 + (y - ty) ** 2;
      if (d < bd) { bd = d; best = { x, y }; }
    }
    return best || { x: 0, y: 0 };
  }

  /** A* over tiles (8-dir with no corner cutting). Returns floor-px waypoints (tile centres) or null. */
  path(fromFx, fromFy, toTx, toTy, { allowBlockedGoal = false } = {}) {
    const sx = Math.floor(fromFx / T), sy = Math.floor(fromFy / T);
    if (sx === toTx && sy === toTy) return [{ x: toTx * T + 8, y: toTy * T + 10 }];
    const W = this.W, key = (x, y) => y * W + x;
    const open = [[sx, sy]], g = new Map([[key(sx, sy), 0]]), from = new Map(), closed = new Set();
    const h = (x, y) => Math.hypot(x - toTx, y - toTy);
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (g.get(key(...open[i])) + h(...open[i]) < g.get(key(...open[bi])) + h(...open[bi])) bi = i;
      const [cx, cy] = open.splice(bi, 1)[0];
      const ck = key(cx, cy);
      if (cx === toTx && cy === toTy) {
        const out = []; let k = ck;
        while (k !== key(sx, sy)) { out.unshift({ x: (k % W) * T + 8, y: Math.floor(k / W) * T + 10 }); k = from.get(k); }
        return out;
      }
      closed.add(ck);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = cx + dx, ny = cy + dy, nk = key(nx, ny);
        if (nx < 0 || ny < 0 || nx >= this.W || ny >= this.H || closed.has(nk)) continue;
        const goal = nx === toTx && ny === toTy;
        if (this.isBlocked(nx, ny) && !(goal && allowBlockedGoal)) continue;
        if (dx && dy && (this.isBlocked(cx + dx, cy) || this.isBlocked(cx, cy + dy))) continue;
        const ng = g.get(ck) + (dx && dy ? 1.414 : 1);
        if (ng < (g.get(nk) ?? 1e9)) { g.set(nk, ng); from.set(nk, ck); if (!open.some(([a, b]) => a === nx && b === ny)) open.push([nx, ny]); }
      }
      if (closed.size > 2000) break;
    }
    return null;
  }

  // ---------- actors
  addActor(a) {
    const actor = { dir: 'down', frame: 0, animT: 0, path: null, sitting: null, bubble: null, speed: 64, ...a };
    this.actors.push(actor);
    return actor;
  }
  removeActor(a) { this.actors = this.actors.filter(x => x !== a); }

  walkTo(a, tx, ty, opts) {
    a.sitting = null;
    const p = this.path(a.fx, a.fy, tx, ty, opts);
    a.path = p; return !!p;
  }
  sit(a, seat) {
    // approach a free tile next to the seat, then hop on
    const spots = [[0, 1], [-1, 0], [1, 0], [0, -1]].map(([dx, dy]) => ({ x: seat.x + dx, y: seat.y + dy })).filter(s => !this.isBlocked(s.x, s.y));
    if (!spots.length) return false;
    spots.sort((p, q) => Math.hypot(p.x * T - a.fx, p.y * T - a.fy) - Math.hypot(q.x * T - a.fx, q.y * T - a.fy));
    a.path = this.path(a.fx, a.fy, spots[0].x, spots[0].y);
    if (!a.path) return false;
    a.pendingSeat = seat;
    return true;
  }
  seatTaken(seat, except) { return this.actors.some(o => o !== except && o.sitting === seat); }

  /** Particles in internal px. kind: dust | spark | firefly | leaf | mote | twinkle | heart */
  emit(x, y, kind, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = kind === 'spark' ? 20 + Math.random() * 40 : kind === 'dust' ? 10 + Math.random() * 18 : 4;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'spark' ? 15 : kind === 'dust' ? 6 : 0), life: kind === 'firefly' ? 4 + Math.random() * 4 : kind === 'leaf' ? 7 : kind === 'mote' ? 5 + Math.random() * 3 : kind === 'heart' ? 1.4 : 0.6 + Math.random() * 0.5, t: 0, kind, ph: Math.random() * 6 });
    }
    if (this.particles.length > 300) this.particles.splice(0, this.particles.length - 300);
  }
  ambient(dt) {
    if (this.reduceMotion) return;
    this.ambientT -= dt;
    if (this.ambientT > 0) return;
    const W = this.pw, Hh = this.H * T, L = this.loc;
    if (L.outdoor && this.night) { this.ambientT = 0.5; this.emit(this.ox + Math.random() * W, this.floorTop + Math.random() * Hh, 'firefly', 1); }
    else if (L.outdoor) { this.ambientT = 1.4; this.emit(this.ox + Math.random() * W, this.oy - 6, 'leaf', 1); }
    else if (this.id === 'observatory') { this.ambientT = 0.35; this.emit(this.ox + Math.random() * W, this.oy + Math.random() * (this.wallH * T + Hh), 'twinkle', 1); }
    else { this.ambientT = 0.9; this.emit(this.ox + Math.random() * W, this.oy + 10 + Math.random() * (this.wallH * T + Hh - 20), 'mote', 1); }
  }
  updateParticles(dt) {
    for (const p of this.particles) {
      p.t += dt;
      if (p.kind === 'firefly') { p.x += Math.sin(p.t * 1.3 + p.ph) * 6 * dt; p.y += Math.cos(p.t * 0.9 + p.ph) * 5 * dt; }
      else if (p.kind === 'leaf') { p.x += Math.sin(p.t * 1.8 + p.ph) * 14 * dt + 4 * dt; p.y += 14 * dt; }
      else if (p.kind === 'mote') { p.x += Math.sin(p.t * 0.7 + p.ph) * 2 * dt; p.y -= 1.5 * dt; }
      else if (p.kind === 'heart') { p.y -= 14 * dt; }
      else if (p.kind !== 'twinkle') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy = p.vy * 0.92 + (p.kind === 'spark' ? 30 : 4) * dt; }
    }
    this.particles = this.particles.filter(p => p.t < p.life);
  }
  drawParticles(g) {
    for (const p of this.particles) {
      const k = 1 - p.t / p.life, x = Math.round(p.x), y = Math.round(p.y);
      switch (p.kind) {
        case 'dust': g.fillStyle = `rgba(232,220,200,${k * 0.8})`; g.fillRect(x, y, 2, 2); break;
        case 'spark': g.fillStyle = Math.floor(p.t * 12) % 2 ? '#fff2a8' : '#e6b84a'; g.globalAlpha = k; g.fillRect(x, y, 1, 1); g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); g.globalAlpha = 1; break;
        case 'firefly': { const b = (Math.sin(p.t * 3 + p.ph) + 1) / 2 * Math.min(1, k * 3, p.t * 2); g.fillStyle = `rgba(230,255,140,${b})`; g.fillRect(x, y, 1, 1); g.fillStyle = `rgba(230,255,140,${b * 0.25})`; g.fillRect(x - 1, y - 1, 3, 3); break; }
        case 'leaf': g.fillStyle = Math.sin(p.t * 4 + p.ph) > 0 ? '#e8a04a' : '#c97a2a'; g.globalAlpha = Math.min(1, k * 2); g.fillRect(x, y, 2, 1); g.globalAlpha = 1; break;
        case 'mote': g.fillStyle = `rgba(255,240,200,${Math.min(1, p.t, k) * 0.45})`; g.fillRect(x, y, 1, 1); break;
        case 'twinkle': { const b = Math.sin(p.t / p.life * Math.PI); g.fillStyle = `rgba(255,246,200,${b})`; g.fillRect(x, y, 1, 1); if (b > 0.7) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } break; }
        case 'heart': g.fillStyle = `rgba(224,123,161,${k})`; g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x - 1, y + 1, 3, 1); g.fillRect(x, y + 2, 1, 1); break;
      }
    }
  }

  update(dt) {
    this.time += dt;
    this.ambient(dt);
    this.updateParticles(dt);
    updateCritters(this, dt);
    for (const a of this.actors) {
      a.moving = false;
      if (a.bubble && (a.bubble.until -= dt) <= 0) a.bubble = null;
      if (a.sitting) continue;
      let vx = 0, vy = 0;
      if (a.input && (a.input.x || a.input.y)) {
        vx = a.input.x; vy = a.input.y; a.path = null; a.pendingSeat = null;
      } else if (a.path?.length) {
        const wp = a.path[0], dx = wp.x - a.fx, dy = wp.y - a.fy, d = Math.hypot(dx, dy);
        if (d < 1.5) { a.path.shift(); if (!a.path.length) { a.path = null; this.arrived(a); } continue; }
        vx = dx / d; vy = dy / d;
      }
      if (vx || vy) {
        const l = Math.hypot(vx, vy); vx /= l; vy /= l;
        const step = a.speed * dt;
        const nx = a.fx + vx * step, ny = a.fy + vy * step;
        if (this.walkable(nx, a.fy)) a.fx = nx;
        if (this.walkable(a.fx, ny)) a.fy = ny;
        a.fx = Math.max(3, Math.min(this.pw - 3, a.fx)); a.fy = Math.max(2, Math.min(this.H * T - 1, a.fy));
        a.dir = Math.abs(vx) > Math.abs(vy) * 1.1 ? 'side' : vy < 0 ? 'up' : 'down';
        if (a.dir === 'side') a.flip = vx < 0;
        a.moving = true;
        a.animT += dt * (a.speed / 64) * 8;
        a.frame = Math.floor(a.animT) % 4;
        a.lastMove = { x: vx, y: vy };
        a.onMove?.(a);
      } else { a.frame = 0; a.animT = 0; }
    }
  }
  arrived(a) {
    if (a.pendingSeat) {
      const s = a.pendingSeat; a.pendingSeat = null;
      if (this.seatTaken(s, a)) return;
      a.sitting = s; a.fx = s.x * T + s.w * 8; a.fy = s.y * T + s.h * T - 3;
      a.dir = s.flip ? 'side' : 'down'; a.flip = !!s.flip;
      if (s.id === 'bench') a.fy -= 2;
    }
    a.onArrive?.(a);
  }
  standUp(a) {
    if (!a.sitting) return;
    const s = a.sitting; a.sitting = null;
    const spot = this.nearestFree(s.x, s.y + s.h);
    a.fx = spot.x * T + 8; a.fy = spot.y * T + 10;
  }
  say(a, text, secs = 4) { a.bubble = { text, until: secs }; }

  // ---------- rendering
  tick() { return Math.floor(this.time * 4) % 4; }
  screenOf(fx, fy) { return { x: this.ox + fx, y: this.floorTop + fy }; }

  drawItem(g, it, t) {
    const spr = itemSprite(it.id, ANIMATED.has(it.id) ? t : 0, { night: this.night });
    if (!spr) return null;
    let x, y;
    if (it.wall) { x = this.ox + Math.round(it.x * T); y = this.oy + Math.round(it.y * T) + (this.loc.outdoor ? 0 : 0); }
    else if (it.rug) { x = this.ox + it.x * T + Math.round((it.w * T - spr.width) / 2); y = this.floorTop + it.y * T + Math.round((it.h * T - spr.height) / 2); }
    else { x = this.ox + it.x * T + Math.round((it.w * T - spr.width) / 2); y = this.floorTop + (it.y + it.h) * T - spr.height; }
    if (it.flip) { g.save(); g.translate(x + spr.width, y); g.scale(-1, 1); g.drawImage(spr, 0, 0); g.restore(); }
    else g.drawImage(spr, x, y);
    it._box = { x, y, w: spr.width, h: spr.height };
    return it._box;
  }

  drawWalls(g, t) {
    const { ox, oy, floorTop, loc } = this;
    // wall band
    for (let y = 0; y < loc.wallH; y++) for (let x = 0; x < loc.W; x++) {
      const id = loc.wallTile === 'facade' ? null : loc.wallTile;
      if (id) g.drawImage(tileSprite(id, x, y), ox + x * T, oy + y * T);
      else g.drawImage(facadeTile(x, y), ox + x * T, oy + y * T);
    }
    if (loc.outdoor) {
      // roof edge
      g.drawImage(roofStrip(loc.W), ox, oy - 8);
    } else {
      // wainscot + skirting
      g.fillStyle = 'rgba(42,29,51,0.18)'; g.fillRect(ox, floorTop - 10, this.pw, 10);
      g.fillStyle = shade('#6a4330', 0); g.fillRect(ox, floorTop - 3, this.pw, 3);
      g.fillStyle = OUTLINE; g.fillRect(ox, floorTop - 1, this.pw, 1);
      // crown moulding
      g.fillStyle = '#6a4330'; g.fillRect(ox, oy, this.pw, 3); g.fillStyle = OUTLINE; g.fillRect(ox, oy + 3, this.pw, 1);
    }
  }

  drawFloor(g, t) {
    const { ox, floorTop, loc } = this;
    for (let y = 0; y < loc.H; y++) for (let x = 0; x < loc.W; x++) {
      const id = loc.floor ? loc.floor(x, y) : loc.floorTile;
      g.drawImage(tileSprite(id, x, y, id === 'water' ? t : 0), ox + x * T, floorTop + y * T);
    }
    if (!loc.outdoor) { // soft shadow under the back wall
      g.fillStyle = 'rgba(42,29,51,0.22)'; g.fillRect(ox, floorTop, this.pw, 3);
      g.fillStyle = 'rgba(42,29,51,0.10)'; g.fillRect(ox, floorTop + 3, this.pw, 3);
    }
    // exits: doormats
    for (const e of loc.exits || []) {
      if (e.dir !== 'down') continue;
      g.fillStyle = '#7a2f45'; g.fillRect(ox + e.x * T + 1, floorTop + e.y * T + 6, 14, 10);
      g.fillStyle = '#a8485f'; g.fillRect(ox + e.x * T + 2, floorTop + e.y * T + 7, 12, 1);
    }
  }

  drawFrame(g) {
    if (!this.loc.sideWalls) return;
    const { ox, oy, pw, floorTop } = this, bottom = floorTop + this.H * T;
    g.fillStyle = '#3b2f4a'; g.fillRect(ox - 6, oy - 2, 6, bottom - oy + 8); g.fillRect(ox + pw, oy - 2, 6, bottom - oy + 8);
    g.fillRect(ox - 6, bottom, pw + 12, 6); g.fillRect(ox - 6, oy - 4, pw + 12, 4);
    g.fillStyle = '#5a4a6e'; g.fillRect(ox - 6, oy - 4, pw + 12, 1);
    // gap in the front wall where the exits are
    for (const e of this.loc.exits || []) if (e.dir === 'down') { g.fillStyle = '#b07d52'; g.fillRect(ox + e.x * T, bottom, T, 6); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(ox + e.x * T, bottom + 3, T, 3); }
    g.fillStyle = OUTLINE;
    g.fillRect(ox - 7, oy - 5, 1, bottom - oy + 12); g.fillRect(ox + pw + 6, oy - 5, 1, bottom - oy + 12); g.fillRect(ox - 7, bottom + 6, pw + 14, 1); g.fillRect(ox - 7, oy - 5, pw + 14, 1);
  }

  drawActor(g, a) {
    const s = this.screenOf(a.fx, a.fy);
    if (a.kind === 'pet') {
      const spr = petSprite(a.petId, a.moving ? 'walk' : 'sit', a.moving ? Math.floor(a.animT / 2) % 2 : 0);
      if (!spr) return;
      const hop = a.hop && a.moving ? -Math.abs(Math.sin(a.animT * 1.6)) * 3 : 0;
      g.fillStyle = 'rgba(42,29,51,0.25)'; g.fillRect(Math.round(s.x - 5), Math.round(s.y - 1), 10, 2);
      const x = Math.round(s.x - spr.width / 2), y = Math.round(s.y - spr.height + hop);
      if (a.flip) { g.save(); g.translate(x + spr.width, y); g.scale(-1, 1); g.drawImage(spr, 0, 0); g.restore(); } else g.drawImage(spr, x, y);
      a._box = { x, y, w: spr.width, h: spr.height };
      return;
    }
    const frame = a.sitting ? 'sit' : a.frame;
    const spr = characterSprite(a.avatar, a.dir, frame);
    const x = Math.round(s.x - CHAR_W / 2), y = Math.round(s.y - CHAR_H + 2);
    if (!a.sitting) { g.fillStyle = 'rgba(42,29,51,0.28)'; g.fillRect(x + 5, Math.round(s.y) - 1, 10, 2); g.fillRect(x + 6, Math.round(s.y), 8, 1); }
    if (a.flip && a.dir === 'side') { g.save(); g.translate(x + CHAR_W, y); g.scale(-1, 1); g.drawImage(spr, 0, 0); g.restore(); }
    else g.drawImage(spr, x, y);
    a._box = { x: x + 3, y: y + 2, w: CHAR_W - 6, h: CHAR_H - 3 };
  }

  render(g) {
    const t = this.tick();
    g.imageSmoothingEnabled = false;
    this.drawWalls(g, t);
    for (const it of this.items) if (it.wall) this.drawItem(g, it, t);
    this.drawFloor(g, t);
    for (const it of this.items) if (it.rug) this.drawItem(g, it, t);
    if (this.editing) this.drawGrid(g);
    // y-sorted floor items + actors
    const list = [];
    for (const it of this.items) if (!it.wall && !it.rug) list.push({ k: (it.y + it.h) * T - 0.5, it });
    for (const a of this.actors) list.push({ k: a.sitting ? (a.sitting.y + a.sitting.h) * T + 0.2 : a.fy, a });
    for (const c of this.critters) if (!critterFlying(c)) list.push({ k: c.y, c });
    list.sort((p, q) => p.k - q.k);
    for (const e of list) e.it ? this.drawItem(g, e.it, t) : e.c ? drawCritter(g, this, e.c) : this.drawActor(g, e.a);
    for (const c of this.critters) if (critterFlying(c) && !(this.night && critterGlows(c))) drawCritter(g, this, c);
    this.drawParticles(g);
    if (this.ghost) this.drawGhost(g);
    if (this.cursor && this.editing) {
      const x = this.ox + this.cursor.x * T, y = this.floorTop + this.cursor.y * T;
      g.strokeStyle = '#f2d36b'; g.lineWidth = 1; g.setLineDash([2, 2]); g.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1); g.setLineDash([]);
    }
    if (this.highlight?._box) { const b = this.highlight._box; g.strokeStyle = '#ffe08a'; g.lineWidth = 1; g.strokeRect(b.x - 0.5, b.y - 0.5, b.w + 1, b.h + 1); }
    this.drawFrame(g);
    if (this.night) { this.drawNight(g); for (const c of this.critters) if (critterGlows(c)) drawCritter(g, this, c); for (const p of this.particles) if (p.kind === 'firefly' || p.kind === 'twinkle') { const b = p.kind === 'firefly' ? (Math.sin(p.t * 3 + p.ph) + 1) / 2 : Math.sin(p.t / p.life * Math.PI); g.fillStyle = `rgba(230,255,160,${b * 0.9})`; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); } }
  }

  drawGrid(g) {
    g.fillStyle = 'rgba(255,255,255,0.07)';
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) if ((x + y) % 2) g.fillRect(this.ox + x * T, this.floorTop + y * T, T, T);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 0; y < this.wallH; y++) for (let x = 0; x < this.W; x++) if ((x + y) % 2) g.fillRect(this.ox + x * T, this.oy + y * T, T, T);
  }
  drawGhost(g) {
    const gh = this.ghost, meta = ITEM_BY_ID[gh.id];
    const it = { ...gh, w: meta.w, h: meta.h, wall: meta.kind === 'wall', rug: meta.kind === 'rug' };
    const fx = this.ox + gh.x * T, fy = it.wall ? this.oy + gh.y * T : this.floorTop + gh.y * T;
    g.fillStyle = gh.valid ? 'rgba(120,230,140,0.35)' : 'rgba(240,80,90,0.45)';
    g.fillRect(fx, fy, it.w * T, it.h * T);
    g.globalAlpha = 0.85; this.drawItem(g, it, 0); g.globalAlpha = 1;
  }

  drawNight(g) {
    const lights = [];
    for (const it of this.items) if (it.light && it._box) lights.push({ x: it._box.x + it._box.w / 2, y: it._box.y + Math.min(8, it._box.h / 3), c: it.light, r: it.id === 'fireplace' ? 70 : it.id === 'lamppost' ? 60 : 44 });
    for (const it of this.items) if ((it.id === 'window_round' || it.id === 'wall_window') && it._box && this.loc.outdoor) lights.push({ x: it._box.x + it._box.w / 2, y: it._box.y + it._box.h / 2, c: '#ffcf6e', r: 26 });
    const L = getLightCanvas(this.viewW, this.viewH);
    const lg = L.getContext('2d');
    lg.globalCompositeOperation = 'source-over';
    lg.clearRect(0, 0, L.width, L.height);
    lg.fillStyle = this.loc.outdoor ? 'rgba(18,16,58,0.55)' : 'rgba(26,18,52,0.42)';
    lg.fillRect(0, 0, L.width, L.height);
    lg.globalCompositeOperation = 'destination-out';
    const flick = Math.sin(this.time * 9) * 1.5 + Math.sin(this.time * 23) * 0.8;
    for (const l of lights) {
      const r = l.r + flick, gr = lg.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
      gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      lg.fillStyle = gr; lg.beginPath(); lg.arc(l.x, l.y, r, 0, Math.PI * 2); lg.fill();
    }
    g.drawImage(L, 0, 0);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const r = l.r * 0.6, gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
      gr.addColorStop(0, l.c + '30'); gr.addColorStop(1, l.c + '00');
      g.fillStyle = gr; g.beginPath(); g.arc(l.x, l.y, r, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  // ---------- picking (internal px)
  pick(x, y) {
    const inBox = b => b && x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;
    const byDepth = [...this.actors].sort((p, q) => q.fy - p.fy);
    for (const a of byDepth) if (a.kind !== 'pet' && inBox(a._box)) return { type: 'actor', actor: a };
    for (const a of byDepth) if (a.kind === 'pet' && inBox(a._box)) return { type: 'actor', actor: a };
    const floorItems = this.items.filter(i => !i.wall && !i.rug).sort((p, q) => (q.y + q.h) - (p.y + p.h));
    for (const it of floorItems) if (inBox(it._box) && opaqueAt(it, x, y)) return { type: 'item', item: it };
    const fx = x - this.ox, fy = y - this.floorTop;
    if (fx >= 0 && fy >= 0 && fx < this.pw && fy < this.H * T) {
      const tx = Math.floor(fx / T), ty = Math.floor(fy / T);
      const ex = this.exitAt(tx, ty);
      if (ex) return { type: 'exit', exit: ex, tx, ty };
      const rug = this.items.filter(i => i.rug).reverse().find(i => inBox(i._box));
      return { type: 'floor', tx, ty, fx, fy, rug };
    }
    for (const it of [...this.items].reverse()) if (it.wall && inBox(it._box)) {
      const ex = (this.loc.exits || []).find(e => e.dir === 'up' && e.x >= it.x - 0.5 && e.x < it.x + it.w + 0.5 && (e.label === it.label || !it.label));
      if (ex) return { type: 'exit', exit: ex, tx: ex.x, ty: ex.y };
      return { type: 'wall', item: it };
    }
    if (y >= this.oy && y < this.floorTop && x >= this.ox && x < this.ox + this.pw) return { type: 'wallspot', tx: Math.floor((x - this.ox) / T), ty: Math.floor((y - this.oy) / T) };
    return null;
  }
}

function opaqueAt(it, x, y) {
  const spr = itemSprite(it.id, 0, {});
  try {
    const lx = Math.floor(x - it._box.x), ly = Math.floor(y - it._box.y);
    const px = spr.getContext('2d').getImageData(it.flip ? spr.width - 1 - lx : lx, ly, 1, 1).data;
    return px[3] > 0;
  } catch { return true; }
}

let lightCanvas;
function getLightCanvas(w, h) {
  if (!lightCanvas) lightCanvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  if (lightCanvas.width !== w || lightCanvas.height !== h) { lightCanvas.width = w; lightCanvas.height = h; }
  return lightCanvas;
}

function facadeTile(x, y) {
  return sprite(`facade|${x % 4}|${y}`, 16, 16, p => {
    p.rect(0, 0, 16, 16, '#b8a68e');
    const off = (y % 2) * 8;
    p.hline(0, 7, 16, '#9a8a74'); p.hline(0, 15, 16, '#9a8a74');
    p.vline((off + 3) % 16, 0, 7, '#9a8a74'); p.vline((off + 11) % 16, 8, 7, '#9a8a74');
    const R = rng(x * 9 + y); for (let i = 0; i < 3; i++) p.px(R() * 16 | 0, R() * 16 | 0, '#c9b9a2');
    if (y === 3) { p.rect(0, 13, 16, 3, '#8a7a66'); p.hline(0, 13, 16, '#a89880'); }
  });
}
function roofStrip(W) {
  return sprite(`roof|${W}`, W * T, 12, p => {
    p.rect(0, 0, W * T, 10, '#5e3c73'); for (let x = 0; x < W * T; x += 6) { p.vline(x, 2, 8, '#4a2f5c'); p.px(x + 3, 9, '#7a5290'); }
    p.hline(0, 0, W * T, '#7a5290'); p.hline(0, 10, W * T, OUTLINE); p.rect(0, 11, W * T, 1, '#2a1d3380');
  });
}

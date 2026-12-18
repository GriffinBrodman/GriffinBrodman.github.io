// Small ambient life: birds that land and peck in the courtyard and scatter when someone walks
// close, butterflies over the flowers by day, moths circling lamps at night, and a library mouse.
// Critters live in floor-local pixels like actors; they never block anything.
import { ART } from '../art/furniture.js';

const T = 16;
const near = (sc, x, y, r) => sc.actors.some(a => Math.hypot(a.fx - x, a.fy - y) < r);

export function updateCritters(sc, dt) {
  if (sc.reduceMotion) { sc.critters.length = 0; return; }
  sc.critterT -= dt;
  if (sc.critterT <= 0) { sc.critterT = 2.5 + Math.random() * 4; spawn(sc); }
  for (const c of sc.critters) { c.t += dt; KINDS[c.kind].update(sc, c, dt); }
  sc.critters = sc.critters.filter(c => !c.dead);
}

function spawn(sc) {
  const L = sc.loc, n = k => sc.critters.filter(c => c.kind === k).length;
  if (L.outdoor && !sc.night) {
    if (n('bird') < 3) {
      const t = sc.randomFreeTile(Math.random);
      const x = t.x * T + 4 + Math.random() * 8, y = t.y * T + 6 + Math.random() * 6;
      if (!near(sc, x, y, 40)) sc.critters.push({ kind: 'bird', state: 'fly', x: x + (Math.random() < 0.5 ? -90 : 90), y: -60, tx: x, ty: y, t: 0, hop: 1, life: 30 + Math.random() * 30, flip: false, col: Math.random() < 0.3 ? 1 : 0 });
    }
    const flowers = sc.items.filter(i => i.id === 'flowers' || i.id === 'flower_pot');
    if (flowers.length && n('butterfly') < 2 && Math.random() < 0.5) {
      const f = flowers[Math.random() * flowers.length | 0];
      sc.critters.push({ kind: 'butterfly', ax: f.x * T + 8, ay: f.y * T + 6, x: f.x * T + 8, y: f.y * T, t: 0, life: 25 + Math.random() * 15, ph: Math.random() * 6, col: Math.random() < 0.5 ? 0 : 1 });
    }
  }
  if (sc.night && n('moth') < 2) {
    const lights = sc.items.filter(i => i.light && !i.wall && i.id !== 'fireplace' && ART[i.id]);
    if (lights.length) {
      const l = lights[Math.random() * lights.length | 0];
      sc.critters.push({ kind: 'moth', ax: l.x * T + l.w * 8, ay: (l.y + l.h) * T - ART[l.id].h + 5, x: 0, y: 0, t: 0, life: 20 + Math.random() * 20, ph: Math.random() * 6, r: 5 + Math.random() * 4 });
    }
  }
  if (sc.id === 'library' && n('mouse') < 1 && Math.random() < 0.12) {
    const left = Math.random() < 0.5;
    // run along the first floor row that is mostly clear, so the mouse is visible in front of the shelves
    let row = 0; for (let y = 0; y < sc.H; y++) { let free = 0; for (let x = 0; x < sc.W; x++) if (!sc.isBlocked(x, y)) free++; if (free >= sc.W * 0.7) { row = y; break; } }
    sc.critters.push({ kind: 'mouse', x: left ? -6 : sc.pw + 6, y: row * T + 12, dir: left ? 1 : -1, t: 0, pause: 0.6 + Math.random() * 2, stopAt: sc.pw * (0.3 + Math.random() * 0.4), stopped: false });
  }
}

const KINDS = {
  bird: {
    update(sc, c, dt) {
      if (c.state === 'fly') {
        const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
        c.flip = dx < 0;
        if (d < 2) { c.state = 'ground'; c.hop = 0.5; return; }
        const sp = Math.min(80, d * 2 + 20) * dt;
        c.x += dx / d * sp; c.y += dy / d * sp;
        if (near(sc, c.tx, c.ty, 26)) KINDS.bird.flee(sc, c);
        return;
      }
      if (c.state === 'flee') {
        c.x += c.vx * dt; c.y += c.vy * dt; c.vy -= 30 * dt;
        if (c.y < -90 || c.x < -40 || c.x > sc.pw + 40) c.dead = true;
        return;
      }
      // on the ground: peck, hop, and scatter when anyone comes close
      if (near(sc, c.x, c.y, 24) || c.t > c.life) { KINDS.bird.flee(sc, c); return; }
      c.peck = Math.max(0, (c.peck || 0) - dt);
      if ((c.hop -= dt) > 0) return;
      c.hop = 0.5 + Math.random() * 1.6;
      if (Math.random() < 0.45) { c.peck = 0.35; return; }
      const nx = c.x + (Math.random() - 0.5) * 14, ny = c.y + (Math.random() - 0.5) * 8;
      if (sc.walkable(nx, ny)) { c.flip = nx < c.x; c.x = nx; c.y = ny; c.hopT = 0.15; }
    },
    flee(sc, c) {
      const a = sc.actors.reduce((b, a) => (!b || Math.hypot(a.fx - c.x, a.fy - c.y) < Math.hypot(b.fx - c.x, b.fy - c.y) ? a : b), null);
      const away = a ? Math.sign(c.x - a.fx) || 1 : 1;
      c.state = 'flee'; c.vx = away * (60 + Math.random() * 30); c.vy = -50 - Math.random() * 20; c.flip = away < 0;
    },
    draw(g, sc, c) {
      const s = sc.screenOf(c.x, c.y), x = Math.round(s.x), y = Math.round(s.y - (c.hopT > 0 ? 2 : 0));
      if (c.hopT > 0) c.hopT -= 1 / 60;
      const body = c.col ? '#7a8a9a' : '#8a5a3a', dark = c.col ? '#4e5a68' : '#5a3a26', f = c.flip ? -1 : 1;
      const px = (dx, dy, w = 1, h = 1) => g.fillRect(f > 0 ? x + dx : x - dx - w + 1, y + dy, w, h);
      if (c.state === 'ground') {
        g.fillStyle = 'rgba(42,29,51,0.25)'; px(-2, 1, 5, 1);
        g.fillStyle = body; px(-2, -2, 4, 2);
        g.fillStyle = dark; px(-3, -2, 1, 1);
        g.fillStyle = body; if (c.peck > 0) px(2, -1, 2, 2); else px(1, -4, 2, 2);
        g.fillStyle = '#e6b84a'; if (c.peck > 0) px(4, 0); else px(3, -3);
        g.fillStyle = '#1d1626'; if (!(c.peck > 0)) px(2, -4);
      } else {
        const up = Math.floor(c.t * 12) % 2;
        g.fillStyle = body; px(-2, -1, 4, 2); px(2, -2, 1, 1);
        g.fillStyle = dark; if (up) px(-1, -3, 2, 2); else px(-1, 1, 2, 2);
        g.fillStyle = '#e6b84a'; px(3, -2);
      }
    },
    flying: c => c.state !== 'ground',
  },
  butterfly: {
    update(sc, c, dt) {
      const leaving = c.t > c.life;
      c.x = c.ax + Math.sin(c.t * 0.8 + c.ph) * 16 + Math.sin(c.t * 2.3) * 3 + (leaving ? (c.t - c.life) * 25 : 0);
      c.y = c.ay + Math.cos(c.t * 1.1 + c.ph) * 6 - 10 - (leaving ? (c.t - c.life) * 30 : 0);
      if (c.y < -80) c.dead = true;
    },
    draw(g, sc, c) {
      const s = sc.screenOf(c.x, c.y), x = Math.round(s.x), y = Math.round(s.y);
      const open = Math.floor(c.t * 8) % 2;
      g.fillStyle = c.col ? '#f2d36b' : '#f2a0c0';
      if (open) { g.fillRect(x - 2, y - 1, 2, 2); g.fillRect(x + 1, y - 1, 2, 2); } else { g.fillRect(x - 1, y - 2, 1, 2); g.fillRect(x + 1, y - 2, 1, 2); }
      g.fillStyle = '#3b2f4a'; g.fillRect(x, y - 1, 1, 2);
    },
    flying: () => true,
  },
  moth: {
    update(sc, c, dt) {
      c.x = c.ax + Math.cos(c.t * 3.2 + c.ph) * c.r + Math.sin(c.t * 7) * 1.5;
      c.y = c.ay + Math.sin(c.t * 4.1 + c.ph) * c.r * 0.5;
      if (c.t > c.life) c.dead = true;
    },
    draw(g, sc, c) {
      const s = sc.screenOf(c.x, c.y), x = Math.round(s.x), y = Math.round(s.y);
      g.fillStyle = Math.floor(c.t * 14) % 2 ? '#efe4cc' : '#c9bda5';
      g.fillRect(x, y, 1, 1); g.fillRect(x - 1, y - (Math.floor(c.t * 14) % 2), 1, 1); g.fillRect(x + 1, y - (Math.floor(c.t * 14) % 2), 1, 1);
    },
    flying: () => true, glow: true,
  },
  mouse: {
    update(sc, c, dt) {
      const scared = near(sc, c.x, c.y, 30);
      if (!c.stopped && (c.dir > 0 ? c.x >= c.stopAt : c.x <= c.stopAt)) { c.stopped = true; c.wait = c.pause; }
      if (c.wait > 0 && !scared) { c.wait -= dt; return; }
      c.x += c.dir * (scared ? 110 : 45) * dt;
      if (c.x < -10 || c.x > sc.pw + 10) c.dead = true;
    },
    draw(g, sc, c) {
      const s = sc.screenOf(c.x, c.y), x = Math.round(s.x), y = Math.round(s.y), f = c.dir;
      const px = (dx, dy, w = 1, h = 1) => g.fillRect(f > 0 ? x + dx : x - dx - w + 1, y + dy, w, h);
      g.fillStyle = '#8a8090'; px(-2, -2, 4, 2); px(2, -1, 1, 1);
      g.fillStyle = '#b0a6b8'; px(0, -3, 1, 1);
      g.fillStyle = '#1d1626'; px(2, -2, 1, 1);
      g.fillStyle = '#c99aa8'; px(-4, -1, 2, 1);
    },
    flying: () => false,
  },
};

export const critterFlying = c => KINDS[c.kind].flying(c);
export const critterGlows = c => !!KINDS[c.kind].glow;
export const drawCritter = (g, sc, c) => KINDS[c.kind].draw(g, sc, c);

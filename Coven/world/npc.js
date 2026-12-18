// Async presence: other players' avatars behave like NPCs.
// Where they are: their real location if they were active in the last 2 minutes, otherwise a
// deterministic schedule (same for every viewer) that changes every SLOT_MS.
import { rng } from '../engine/gfx.js';

export const ONLINE_MS = 2 * 60e3;
export const SLOT_MS = 7 * 60e3;
const PLACES = [['home', 34], ['courtyard', 20], ['library', 15], ['tearoom', 16], ['observatory', 10], ['hall', 5]];
// Where the coven tends to gather at each time of day (local hours).
const HANGOUTS = [
  [6, 11, [['courtyard', 3], ['library', 2], ['tearoom', 2]]],
  [11, 17, [['courtyard', 3], ['tearoom', 2], ['library', 2], ['observatory', 1]]],
  [17, 22, [['tearoom', 3], ['observatory', 3], ['library', 1]]],
  [22, 30, [['observatory', 3], ['tearoom', 2]]],
];
const pickW = (R, list) => { let r = R() * list.reduce((n, [, w]) => n + w, 0); for (const [v, w] of list) if ((r -= w) < 0) return v; return list[0][0]; };
/** This slot's gathering spot: the same for every viewer, so friends cluster instead of scattering. */
export function hotspot(now) {
  const slot = Math.floor(now / SLOT_MS), hr = new Date(now).getHours();
  const h = hr < 6 ? hr + 24 : hr;
  const band = HANGOUTS.find(([a, b]) => h >= a && h < b) || HANGOUTS[0];
  return pickW(rng(slot * 31 + 7), band[2]);
}

export function isOnline(p, now) { return now - (p.lastSeen || 0) < ONLINE_MS; }

export function whereIs(p, now) {
  if (isOnline(p, now) && p.location) return p.location;
  const slot = Math.floor(now / SLOT_MS);
  // right after someone logs off, they linger where they were
  if (now - (p.lastSeen || 0) < 25 * 60e3 && p.location) return p.location;
  const R = rng(p.id * 7919 + slot * 104729);
  if (R() < 0.55) return hotspot(now); // most of the time, people drift to where the others are
  let r = R() * 100;
  for (const [place, w] of PLACES) { if ((r -= w) < 0) return place === 'home' ? `room:${p.id}` : place; }
  return `room:${p.id}`;
}

const EMOTES = ['♥', '✦', '♪', '…', '☾', '✧', '?', '!'];
const IDLE_LINES = [
  'the cards are chatty today', 'need more tea', 'shuffling, shuffling…', 'has anyone seen my moon pin?',
  'Mercury is doing something again', 'I love this room', 'the fountain sounds nice', 'cozy', 'hm. interesting.',
  'I should journal about that', 'pull one card with me?', '*hums*',
];
const PLACE_LINES = {
  library: ['so many books on cartomancy', 'shh, reading', 'found a pressed flower in this one'],
  tearoom: ['chamomile or mint?', 'the fire is lovely', 'scones!'],
  observatory: ['look at the stars tonight', 'the orrery hums', 'I can see the Pleiades'],
  courtyard: ['fresh air!', 'did you see the Reading Board?', 'the flowers are blooming'],
};

/** Drive one NPC actor. ctx: { scene, player, latestTitle, now } */
export function npcThink(a, dt, ctx) {
  const { scene } = ctx;
  a.brain ??= { wait: 0.5 + Math.random() * 2, R: rng(`${a.playerId}:${Math.floor(ctx.now / SLOT_MS)}:${Math.random()}`) };
  const b = a.brain;
  if (a.path || a.pendingSeat || b.busy) return;
  const me = ctx.me;
  if (b.greet != null && me) {
    if ((b.greet -= dt) <= 0) {
      b.greet = null; face(a, me);
      ctx.scene.say(a, pickOf(b.R, [`hi ${ctx.meName}!`, `oh, ${ctx.meName}! ♥`, `${ctx.meName}! hello hello`, `hey ${ctx.meName} ✦`, 'look who it is!']), 3);
      b.wait = 2.5;
    }
    return;
  }
  // notice the player standing close by
  if (me && !a.sitting && Math.hypot(me.fx - a.fx, me.fy - a.fy) < 30 && !me.moving) face(a, me);
  b.wait -= dt;
  if (b.wait > 0) return;
  const R = b.R;
  const roll = R();
  if (a.sitting) {
    if (roll < 0.35) { scene.standUp(a); b.wait = 0.5; return; }
    if (roll < 0.55) speak(a, ctx, R);
    b.wait = 3 + R() * 5;
    return;
  }
  if (roll < 0.45) {
    const t = scene.randomFreeTile(R);
    scene.walkTo(a, t.x, t.y);
    b.wait = 1 + R() * 3;
  } else if (roll < 0.65 && scene.seats.length) {
    const free = scene.seats.filter(s => !scene.seatTaken(s, a));
    if (free.length) scene.sit(a, free[R() * free.length | 0]);
    b.wait = 4 + R() * 6;
  } else if (roll < 0.85) {
    speak(a, ctx, R);
    b.wait = 2 + R() * 4;
  } else {
    a.dir = ['down', 'side', 'up'][R() * 3 | 0]; a.flip = R() < 0.5;
    b.wait = 1.5 + R() * 3;
  }
}

const pickOf = (R, list) => list[R() * list.length | 0];
/** Turn a standing actor toward a point/actor. */
export function face(a, o) {
  if (a.sitting) return;
  const dx = o.fx - a.fx, dy = o.fy - a.fy;
  if (Math.abs(dx) >= Math.abs(dy)) { a.dir = 'side'; a.flip = dx < 0; } else a.dir = dy < 0 ? 'up' : 'down';
}

const SMALL_TALK = [
  ['tea?', 'always.'],
  ['which deck are you using lately?', 'the old one. it knows me', 'fair ✦'],
  ['is Mercury retrograde again?', "don't even", '…'],
  ['I keep pulling Cups', 'feelings season', 'ugh. fine'],
  ['shuffle for me?', '*shuffles*', '…the Tower. sorry'],
  ['have you checked the Reading Board?', 'not yet, anything good?', 'go look ✦'],
  ['did you redecorate?', 'a little! come see', '♥'],
  ['do you journal every day?', 'I try. the cards are patient', 'same'],
  ['I had the strangest dream', 'the High Priestess kind?', 'exactly that kind'],
  ['how do you read reversals?', 'blocked energy, mostly', 'hm, I just flip them'],
  ['the Hermit keeps showing up for me', 'maybe you need a quiet week', 'or a lantern'],
  ['what spread are you doing tonight?', 'Celtic Cross, I have time', 'brave'],
  ['I cleansed my deck with moonlight', 'did it work?', 'it feels lighter ✦'],
  ['do court cards ever mean actual people?', 'sometimes! usually a mood', 'the Queen of Cups is definitely you'],
  ['look at the fire', 'so cozy', '♥'],
  ['I want to repaint my room', 'go for wallpaper with stars', 'yes!!'],
  ['which suit are you lately?', 'swords. too many thoughts', 'cups for me. too many feelings'],
  ['the Star came up again', "that's a good sign", 'I needed that'],
];
const RECENT = []; // the last few small-talk exchanges, so chats don't repeat
const REACT = ['ooh. how do you feel about it?', 'that card again?!', 'a good omen, I think', 'sit with that one ✦', 'interesting…', 'mm, that tracks'];
/** A little conversation between two NPCs, drawn from what's really going on in the coven. */
function makeConvo(A, B, ctx, R) {
  const pa = ctx.playerOf(A), pb = ctx.playerOf(B), opts = [];
  const cardName = id => ctx.cardName(id);
  if (pa?.daily) opts.push([[A, `I drew ${cardName(pa.daily.card)}${pa.daily.reversed ? ' reversed' : ''} today`], [B, pickOf(R, REACT)], [A, pickOf(R, ['still deciding', "we'll see!", 'I wrote it down', '☾'])]]);
  const tb = ctx.latest.get(B.playerId);
  if (tb) opts.push([[A, `${B.name}, I read your "${tb}"`], [B, 'and?? be honest'], [A, pickOf(R, ['it gave me chills ✦', 'the cards were so clear', 'I have thoughts. tea?'])]]);
  if (pb?.status) opts.push([[A, `"${pb.status}"… tell me more?`], [B, pickOf(R, ['later, over tea', "it's a long story ☾", 'you know how it is'])]]);
  if (ctx.weekly && ctx.weekly.count < 5) opts.push([[A, 'did you draw for the Coven Spread yet?'], [B, pickOf(R, ['not yet! after tea', 'yes, look at the tea room table', 'saving it for tonight ☾'])]]);
  if (ctx.meName && R() < 0.25) opts.push([[A, `${ctx.meName} is here!`], [B, `hi ${ctx.meName}! ♥`]]);
  // don't repeat the last few chats
  const fresh = SMALL_TALK.filter(t => !RECENT.includes(t));
  const talk = pickOf(R, fresh.length ? fresh : SMALL_TALK);
  RECENT.push(talk); if (RECENT.length > 6) RECENT.shift();
  opts.push(talk.map((l, i) => [i % 2 ? B : A, l]));
  return pickOf(R, opts);
}

/** Every so often, two NPCs in the scene find each other and chat. st persists per scene. */
export function npcSocial(st, npcs, dt, ctx) {
  const sc = ctx.scene;
  if (st.convo) return runConvo(st, npcs, dt, ctx);
  st.cool = (st.cool ?? 4 + Math.random() * 6) - dt;
  if (st.cool > 0) return;
  st.cool = 14 + Math.random() * 16;
  const live = [...npcs].filter(a => !a.leaving && !a.pendingSeat && !a.path && !a.brain?.greet);
  if (live.length < 2) { st.cool = 3; return; } // try again soon instead of waiting a whole cooldown
  const R = Math.random;
  const A = live.splice(R() * live.length | 0, 1)[0], B = live[R() * live.length | 0];
  // the one who is standing walks over; two seated friends just talk
  let mover = !A.sitting ? A : !B.sitting ? B : null, other = mover === A ? B : A;
  if (mover) {
    const ox = Math.floor(other.fx / 16), oy = Math.floor(other.fy / 16);
    const spots = [[ox - 1, oy], [ox + 1, oy], [ox, oy + 1], [ox, oy - 1], [ox - 1, oy + 1], [ox + 1, oy + 1]].filter(([x, y]) => !sc.isBlocked(x, y) && !sc.exitAt(x, y));
    if (Math.hypot(mover.fx - other.fx, mover.fy - other.fy) > 22) {
      const s = spots.sort((p, q) => Math.hypot(p[0] * 16 + 8 - mover.fx, p[1] * 16 + 10 - mover.fy) - Math.hypot(q[0] * 16 + 8 - mover.fx, q[1] * 16 + 10 - mover.fy))[0];
      if (!s || !sc.walkTo(mover, s[0], s[1])) { st.cool = 3; return; }
    }
  }
  for (const a of [A, B]) { a.brain ??= { wait: 1, R: Math.random }; a.brain.busy = true; }
  st.convo = { A, B, mover, lines: makeConvo(A, B, ctx, R), i: 0, t: 0.4, timeout: 12 };
}
function runConvo(st, npcs, dt, ctx) {
  const c = st.convo;
  const gone = [c.A, c.B].some(a => a.leaving || ![...npcs].includes(a));
  if (gone || (c.timeout -= dt) < 0 && c.i === 0) return endConvo(st);
  if (c.mover?.path) return;
  if (c.i === 0) { face(c.A, c.B); face(c.B, c.A); }
  if ((c.t -= dt) > 0) return;
  if (c.i >= c.lines.length) return endConvo(st);
  const [who, text] = c.lines[c.i++];
  ctx.scene.say(who, text, 2.8);
  c.t = 2.2 + Math.min(1.6, text.length * 0.04);
}
function endConvo(st) {
  for (const a of [st.convo.A, st.convo.B]) if (a.brain) { a.brain.busy = false; a.brain.wait = 2 + Math.random() * 4; }
  st.convo = null;
}

function speak(a, ctx, R) {
  const r = R();
  const place = ctx.scene.id;
  if (r < 0.15) return ctx.scene.say(a, EMOTES[R() * EMOTES.length | 0], 2.2);
  if (r < 0.5 && ctx.player.status) return ctx.scene.say(a, ctx.player.status, 4.5);
  if (r < 0.62 && ctx.latestTitle) return ctx.scene.say(a, `still thinking about "${ctx.latestTitle}"`, 4.5);
  const pool = [...IDLE_LINES, ...(PLACE_LINES[place] || []), ...(PLACE_LINES[place] || [])];
  ctx.scene.say(a, pool[R() * pool.length | 0], 4);
}

/** Pets trail their owner. */
export function petFollow(pet, owner, dt, scene) {
  if (!owner) return;
  const tx = owner.fx + (owner.flip ? 12 : -12), ty = owner.fy + 2;
  const dx = tx - pet.fx, dy = ty - pet.fy, d = Math.hypot(dx, dy);
  if (d > 140 || (scene && !scene.walkable(pet.fx, pet.fy))) { // teleport if left behind or stuck in furniture
    const t = scene ? scene.nearestFree(Math.floor(tx / 16), Math.floor(ty / 16)) : null;
    pet.fx = t ? t.x * 16 + 8 : tx; pet.fy = t ? t.y * 16 + 10 : ty; pet.input = null; return;
  }
  if (d > (pet.input ? 6 : 18)) pet.input = { x: dx / d, y: dy / d };
  else pet.input = null;
  pet.speed = d > 50 ? 90 : pet.baseSpeed;
}

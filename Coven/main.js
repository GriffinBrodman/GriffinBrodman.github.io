// The Coven — client entry. Owns the loop, the current scene, input, HUD and syncing.
import { api } from './api.js';
import { Scene, VIEW_W, VIEW_H, T } from './world/scene.js';
import { resolveLocation, locationName, COMMON } from './world/locations.js';
import { whereIs, isOnline, npcThink, npcSocial, petFollow, SLOT_MS } from './world/npc.js';
import { CARD_BY_ID } from './shared/tarot.js';
import { PETS } from './shared/pets.js';
import { h, toast, closePanel, isPanelOpen, pic, escPanel, keepFocus, confirmOpen, cancelConfirm } from './ui/dom.js';
import { sfx, unlockAudio, startMusic, setMusic } from './engine/audio.js';
import { itemIcon } from './art/furniture.js';
import { ITEM_BY_ID, isClothing } from './shared/catalog.js';
import { itemPreview } from './ui/shop.js';
import { uiPrefs, applyPrefs } from './ui/prefs.js';
import { openDaily, openWelcome } from './ui/daily.js';
import { openJournal } from './ui/journal.js';
import { openWeekly } from './ui/weekly.js';
import { openCardHistory } from './ui/collection.js';
applyPrefs();
document.addEventListener('panel', () => { if (game.scene) game.scene.reduceMotion = uiPrefs().reduceMotion; });
import { showLogin } from './ui/login.js';
import { openCreator } from './ui/creator.js';
import { openFeed, openNewReading, openReading } from './ui/readings.js';
import { openShop } from './ui/shop.js';
import { startDecorate } from './ui/decorate.js';
import { openCollection } from './ui/collection.js';
import { openProfile } from './ui/profile.js';
import { openMap } from './ui/map.js';
import { openSettings } from './ui/settings.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const g2 = canvas.getContext('2d');
const low = Object.assign(document.createElement('canvas'), { width: VIEW_W, height: VIEW_H });
let lowW = VIEW_W, lowH = VIEW_H;
const lg = low.getContext('2d');

export const game = window.game = {
  me: null, players: [], scene: null, locId: null, player: null, npcs: new Map(), pets: new Map(),
  latest: new Map(), // playerId -> latest reading title
  fade: 0, fadeDir: 0, pendingTravel: null, hover: null, scale: 3, offX: 0, offY: 0, keys: new Set(),
  forceNight: params.has('night') ? params.get('night') === '1' : null,
  clockOffset: 0,
};

// ---------- helpers exposed to UI modules
game.playerById = id => game.players.find(p => p.id === id);
game.isNight = () => {
  if (game.forceNight != null) return game.forceNight;
  const hr = new Date().getHours();
  return hr >= 19 || hr < 7;
};
game.refreshMe = async () => { game.me = await api.me(); syncMeIntoPlayers(); renderHud(); return game.me; };
game.refreshWorld = async () => {
  const w = await api.world();
  game.players = w.players; game.clockOffset = w.now - Date.now();
  syncMeIntoPlayers();
  const r = await api.readings({ limit: 30 }).catch(() => []);
  game.recent = r;
  for (const rd of [...r].reverse()) game.latest.set(rd.playerId, rd.title);
};
game.now = () => Date.now() + game.clockOffset;
game.travel = (to, from = game.locId) => { game.pendingTravel = { to, from }; game.fadeDir = 1; sfx('door'); };
game.rebuildScene = () => enterLocation(game.locId, null, { keepPos: true, instant: true });
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
game.store = store;
game.unread = () => {
  const last = Number(store.get('coven.lastRead') || 0);
  return (game.recent || []).filter(r => r.playerId !== game.me?.id && r.id > last).length;
};
game.markRead = () => {
  game.prevRead = Number(store.get('coven.lastRead') || 0); if (game.recent?.length) store.set('coven.lastRead', String(Math.max(game.prevRead, ...game.recent.map(r => r.id)))); renderHud(); };
game.showUnlocks = ids => {
  ids.forEach((id, i) => setTimeout(() => {
    sfx('unlock');
    const p = game.player; if (p && game.scene) { const s = game.scene.screenOf(p.fx, p.fy - 14); game.scene.emit(s.x, s.y, 'spark', 18); }
    const it = ITEM_BY_ID[id];
    let icon = null; try { icon = it ? itemPreview(game, it, 32) : null; } catch {}
    toast({ kind: 'unlock', title: 'Unlocked!', text: `${it?.name ?? id} is now yours.${it && isClothing(it) ? ' Try it on in your wardrobe.' : ''}`, icon, ms: 5200 });
  }, i * 700));
};
game.bumpStones = (delta, why) => {
  if (!delta) return;
  sfx('coin');
  toast({ title: `+${delta} Moonstones`, text: why });
  const s = document.querySelector('.stones'); s?.classList.remove('pop'); void s?.offsetWidth; s?.classList.add('pop');
};
game.ui = { openFeed, openNewReading, openReading, openShop, openCreator, openCollection, openProfile, openMap, openSettings, startDecorate };

function syncMeIntoPlayers() {
  if (!game.me) return;
  const i = game.players.findIndex(p => p.id === game.me.id);
  const mine = { ...(game.players[i] || {}), ...game.me };
  if (i >= 0) game.players[i] = mine; else game.players.push(mine);
  if (game.player) game.player.avatar = game.me.avatar;
}

// ---------- display sizing
function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(innerWidth * dpr); canvas.height = Math.floor(innerHeight * dpr);
  // Pick the largest whole-number scale at which this location fits between the HUD bars, then make
  // the low-res canvas cover the whole screen at that scale (so wide/tall screens show more margin).
  const inset = (game.insetBottom || 0) * dpr;
  const narrow = innerWidth < 640;
  const topR = (narrow ? 52 : 56) * dpr, botR = inset || (narrow ? 108 : 66) * dpr;
  const cs = game.scene ? game.scene.contentSize() : { w: VIEW_W, h: VIEW_H };
  const outdoor = game.scene?.loc.outdoor;
  // Portrait phones: let wide locations scroll sideways (camera follows you) rather than shrink.
  const scrollW = narrow && !inset ? (outdoor ? 2.1 : 1.6) : 1;
  const fitH = outdoor ? canvas.height / cs.h : (canvas.height - topR - botR) / cs.h;
  const fit = Math.min(canvas.width * scrollW / cs.w, fitH);
  game.scale = fit >= 1 ? Math.max(1, Math.floor(fit)) : Math.max(0.5, fit);
  lowW = Math.ceil(canvas.width / game.scale); lowH = Math.ceil(canvas.height / game.scale);
  if (low.width !== lowW || low.height !== lowH) { low.width = lowW; low.height = lowH; }
  game.offX = Math.floor((canvas.width - lowW * game.scale) / 2);
  game.offY = Math.floor((canvas.height - lowH * game.scale) / 2);
  game.scene?.layout(lowW, lowH, outdoor ? 0 : Math.ceil(topR / game.scale), outdoor ? 0 : Math.ceil(botR / game.scale));
  if (game.player) game.scene?.follow(game.player, true);
}
addEventListener('resize', resize);
game.resize = resize;
document.addEventListener('panel', e => { game.coveredByPanel = !!e.detail; game.skip = 0; });

function toInternal(clientX, clientY) {
  const dpr = window.devicePixelRatio || 1;
  return { x: (clientX * dpr - game.offX) / game.scale, y: (clientY * dpr - game.offY) / game.scale };
}

// ---------- locations
function spawnFor(scene, from) {
  const back = (scene.loc.exits || []).filter(e => e.to === from || (from?.startsWith('room:') && e.to === from));
  if (back.length) {
    const e = back[Math.floor(back.length / 2)];
    const ty = e.dir === 'up' ? e.y + 1 : e.y - 1;
    const tile = scene.isBlocked(e.x, ty) ? scene.nearestFree(e.x, ty) : { x: e.x, y: ty };
    return { fx: tile.x * T + 8, fy: tile.y * T + 10, dir: e.dir === 'up' ? 'down' : 'up' };
  }
  const t = scene.nearestFree(Math.floor(scene.W / 2), Math.floor(scene.H / 2));
  return { fx: t.x * T + 8, fy: t.y * T + 10, dir: 'down' };
}

function enterLocation(id, from, { keepPos = false, instant = false } = {}) {
  let loc = resolveLocation(id, game.players);
  if (!loc) { id = 'courtyard'; loc = resolveLocation(id, game.players); }
  const old = game.player;
  const scene = new Scene(id, loc, { night: game.isNight() });
  scene.reduceMotion = uiPrefs().reduceMotion;
  game.scene = scene; game.locId = id;
  resize();
  game.npcs.clear(); game.pets.clear(); game.social = {};
  let pos;
  if (keepPos && old) pos = { fx: old.fx, fy: old.fy, dir: old.dir };
  else if (!from && game.me.pos && game.me.location === id) pos = { fx: game.me.pos.x, fy: game.me.pos.y, dir: 'down' };
  else pos = spawnFor(scene, from);
  if (scene.isBlocked(Math.floor(pos.fx / T), Math.floor(pos.fy / T))) { const t = scene.nearestFree(Math.floor(pos.fx / T), Math.floor(pos.fy / T)); pos.fx = t.x * T + 8; pos.fy = t.y * T + 10; }
  game.player = scene.addActor({ kind: 'player', playerId: game.me.id, avatar: game.me.avatar, ...pos, speed: 72, onArrive: onPlayerArrive });
  if (game.me.pet) addPet(game.player, game.me.pet);
  populateNpcs(true);
  setMusic(game.isNight() && loc.outdoor ? 'night' : loc.music || 'indoor');
  if (!instant) { api.setLocation(id, { x: game.player.fx, y: game.player.fy }).catch(() => {}); game.me.location = id; }
  renderHud();
}

function addPet(owner, petId) {
  const def = PETS[petId]; if (!def) return;
  const pet = game.scene.addActor({ kind: 'pet', petId, owner, fx: owner.fx - 10, fy: owner.fy + 2, speed: def.speed || 30, baseSpeed: def.speed || 30, hop: !!def.hop });
  game.pets.set(owner, pet);
}

/** Add/remove NPC avatars so the scene matches everyone's whereabouts. */
function populateNpcs(initial = false) {
  const now = game.now();
  let changed = false;
  for (const p of game.players) {
    if (p.id === game.me.id) continue;
    const here = whereIs(p, now) === game.locId;
    const a = game.npcs.get(p.id);
    if (here && !a) {
      const sc = game.scene;
      let pos;
      const okPos = p.pos && p.pos.x >= 0 && p.pos.y >= 0 && p.pos.x < sc.pw && p.pos.y < sc.H * T && !sc.isBlocked(Math.floor(p.pos.x / T), Math.floor(p.pos.y / T));
      if (isOnline(p, now) && okPos && p.location === game.locId) pos = { fx: p.pos.x, fy: p.pos.y };
      else if (initial) {
        let t = sc.randomFreeTile(Math.random);
        for (let k = 0; k < 8 && game.player && Math.hypot(t.x * T + 8 - game.player.fx, t.y * T + 10 - game.player.fy) < 28; k++) t = sc.randomFreeTile(Math.random);
        pos = { fx: t.x * T + 8, fy: t.y * T + 10 };
      }
      else pos = spawnFor(sc, sc.loc.exits?.[0]?.to);
      const actor = sc.addActor({ kind: 'npc', playerId: p.id, avatar: p.avatar, name: p.name, ...pos, speed: 48 + (p.id % 3) * 6 });
      game.npcs.set(p.id, actor); changed = true;
      if (p.pet) addPet(actor, p.pet);
      if (!initial) sc.say(actor, ['hi!', 'oh, hello!', '✦', 'hey you'][p.id % 4], 2.5);
      else if (game.npcs.size <= 2) actor.brain = { wait: 1, R: Math.random, greet: 0.9 + game.npcs.size * 1.1 }; // say hi when you walk in
    } else if (!here && a && !a.leaving) {
      // walk out the nearest exit, then vanish
      const ex = (game.scene.loc.exits || [])[0];
      a.leaving = true;
      if (a.sitting) game.scene.standUp(a);
      if (!ex || !game.scene.walkTo(a, ex.x, ex.y)) removeNpc(p.id);
      else a.onArrive = () => removeNpc(p.id);
    } else if (a) { a.avatar = p.avatar; }
  }
  if (changed && !initial) renderHud();
}

function removeNpc(pid) {
  const a = game.npcs.get(pid); if (!a) return;
  setTimeout(renderHud, 0);
  game.scene.removeActor(a);
  const pet = game.pets.get(a); if (pet) { game.scene.removeActor(pet); game.pets.delete(a); }
  game.npcs.delete(pid);
}

// ---------- interactions
let pendingAction = null;
function onPlayerArrive(a) {
  if (pendingAction) { const f = pendingAction; pendingAction = null; f(); }
}
function approach(tx, ty, then) {
  const p = game.player, sc = game.scene;
  if (Math.hypot(p.fx - (tx * T + 8), p.fy - (ty * T + 8)) < 30) { then(); return; }
  const spots = [[0, 1], [0, -1], [-1, 0], [1, 0], [1, 1], [-1, 1]].map(([dx, dy]) => ({ x: tx + dx, y: ty + dy })).filter(s => !sc.isBlocked(s.x, s.y));
  spots.sort((a, b) => Math.hypot(a.x * T - p.fx, a.y * T - p.fy) - Math.hypot(b.x * T - p.fx, b.y * T - p.fy));
  for (const s of spots) if (sc.walkTo(p, s.x, s.y)) { pendingAction = then; return; }
  then();
}
function interactItem(it) {
  const sc = game.scene;
  const near = () => approach(it.x + Math.floor(it.w / 2), it.y + it.h - 1, () => run());
  const run = () => {
    switch (it.interact) {
      case 'table': return openFeed(game, { player: sc.loc.owner });
      case 'board': game.markRead(); return openFeed(game, {});
      case 'shop': return openShop(game);
      case 'collection': return openCollection(game);
      case 'weekly': return openWeekly(game);
    }
    if (it.seat) { if (!sc.seatTaken(it, game.player)) sc.sit(game.player, it); return; }
  };
  if (it.interact) near();
  else if (it.seat) run();
  else describe(it);
}
/** The thing E would use right now (furniture with a use, a seat, or a friend), or null. */
function nearestInteractable() {
  const p = game.player, sc = game.scene;
  if (!p || !sc) return null;
  let best = null, bd = 30;
  for (const it of sc.items) {
    if (!(it.interact || it.seat)) continue;
    const cx = (it.x + it.w / 2) * T, cy = it.wall ? 0 : (it.y + it.h / 2) * T;
    const d = Math.hypot(cx - p.fx, cy - p.fy) - Math.max(it.w, it.h) * 6;
    if (d < bd) { bd = d; best = it; }
  }
  for (const a of game.npcs.values()) { const d = Math.hypot(a.fx - p.fx, a.fy - p.fy) - 6; if (d < bd) { bd = d; best = a; } }
  return best;
}
const USE_LABEL = { weekly: 'The Coven Spread', table: 'Read the table', board: 'Reading Board', shop: 'Browse the shop', collection: 'Deck Collection' };
function useLabel(t) {
  if (!t) return '';
  if (t.kind === 'npc') return `Visit ${t.name}`;
  if (t.interact) return USE_LABEL[t.interact] || 'Use';
  return t.seat ? (game.player.sitting ? 'Stand up: move' : `Sit on the ${(ITEM_BY_ID[t.id]?.name || 'seat').toLowerCase()}`) : '';
}
const hintEl = Object.assign(document.createElement('div'), { className: 'hint', hidden: true });
hintEl.setAttribute('role', 'status'); hintEl.setAttribute('aria-live', 'polite');
document.body.append(hintEl);
let hintTick = 0;
function updateHint() {
  if (++hintTick % 8) return;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const t = !coarse && !isPanelOpen() && !game.decorating && !game.player?.sitting ? nearestInteractable() : null;
  const txt = t ? `E · ${useLabel(t)}` : '';
  if (hintEl.textContent !== txt) hintEl.textContent = txt;
  hintEl.hidden = !txt;
}
function interactNearest() {
  const sc = game.scene, p = game.player;
  const best = nearestInteractable();
  if (!best) { sc.say(p, '…', 1); return; }
  if (best.kind === 'npc') { sfx('click'); openProfile(game, game.playerById(best.playerId)); return; }
  sfx('click'); interactItem(best);
}
function describe(it) {
  const name = ITEM_BY_ID[it.id]?.name;
  if (name) game.scene.say(game.player, name, 2);
}

function onTap(x, y) {
  unlockAudio(); startMusic();
  if (game.decorating) return;
  const sc = game.scene, hit = sc.pick(x, y);
  if (!hit) return;
  pendingAction = null;
  if (game.player.sitting) sc.standUp(game.player);
  if (hit.type === 'actor') {
    const a = hit.actor;
    if (a === game.player) { sc.say(a, ['✦', '♥', '♪', '☾'][Math.random() * 4 | 0], 1.6); sfx('pop'); return; }
    if (a.kind === 'pet') { sc.say(a, '♥', 1.6); sfx('pop'); return; }
    sfx('click');
    if (!a.sitting) { const dx = game.player.fx - a.fx, dy = game.player.fy - a.fy; a.dir = Math.abs(dx) > Math.abs(dy) ? 'side' : dy < 0 ? 'up' : 'down'; a.flip = dx < 0; a.path = null; if (a.brain) a.brain.wait = 3; }
    sc.say(a, ['hi ' + game.me.name + '!', 'oh hey!', '♥', 'hello hello', '✦ hi ✦'][Math.random() * 5 | 0], 2.5);
    { const s = sc.screenOf(a.fx, a.fy - 30); sc.emit(s.x, s.y, 'heart', 1); }
    return openProfile(game, game.playerById(a.playerId));
  }
  if (hit.type === 'item') { sfx('click'); return interactItem(hit.item); }
  if (hit.type === 'exit') { sc.walkTo(game.player, hit.exit.x, hit.exit.y); pendingAction = () => game.travel(hit.exit.to); return; }
  if (hit.type === 'wall' && hit.item.interact) { sfx('click'); return approach(Math.floor(hit.item.x + hit.item.w / 2), 0, () => interactItem(hit.item)); }
  if (hit.type === 'floor') {
    const ok = sc.walkTo(game.player, hit.tx, hit.ty);
    if (!ok) { const t = sc.nearestFree(hit.tx, hit.ty); sc.walkTo(game.player, t.x, t.y); }
    game.tapMark = { x: hit.tx * T + 8, y: hit.ty * T + 8, t: 0.5 };
  }
}

function hoverAt(x, y) {
  if (game.decorating) return;
  const hit = game.scene?.pick(x, y);
  let label = null, pointer = false;
  if (hit?.type === 'actor' && hit.actor.kind === 'npc') { label = { text: hit.actor.name, actor: hit.actor }; pointer = true; }
  else if (hit?.type === 'item' && (hit.item.interact || hit.item.seat)) {
    const it = hit.item;
    label = { text: { table: 'Readings', board: 'Reading Board', shop: 'Shop', collection: 'Deck Collection' }[it.interact] || ITEM_BY_ID[it.id]?.name || 'Sit', item: it };
    pointer = true;
  } else if (hit?.type === 'exit') { label = { text: `→ ${hit.exit.label}`, exit: hit.exit }; pointer = true; }
  else if (hit?.type === 'wall' && hit.item.interact) { label = { text: 'Deck Collection', item: hit.item }; pointer = true; }
  game.hover = label;
  canvas.style.cursor = pointer ? 'pointer' : 'default';
}

// ---------- input
canvas.addEventListener('pointerdown', e => {
  const p = toInternal(e.clientX, e.clientY);
  if (game.decorating) return game.decorating.pointerDown(p, e);
  onTap(p.x, p.y);
});
canvas.addEventListener('pointermove', e => {
  const p = toInternal(e.clientX, e.clientY);
  if (game.decorating) return game.decorating.pointerMove(p, e);
  if (e.pointerType === 'mouse') hoverAt(p.x, p.y);
});
canvas.addEventListener('pointerup', e => { if (game.decorating) game.decorating.pointerUp?.(toInternal(e.clientX, e.clientY), e); });
addEventListener('keydown', e => {
  if (e.target.closest?.('input,textarea,select')) return;
  unlockAudio(); startMusic();
  if (e.key === 'Escape') { if (confirmOpen()) return cancelConfirm(); if (game.decorating) return game.decorating.key?.(e); if (isPanelOpen()) { escPanel(); sfx('close'); } return; }
  if (confirmOpen()) return;
  if (game.decorating) return game.decorating.key?.(e);
  if (isPanelOpen()) return;
  game.keys.add(e.key.toLowerCase());
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
  if (e.key === 'Enter' || e.key.toLowerCase() === 'e') interactNearest();
});
addEventListener('keyup', e => game.keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => game.keys.clear());

function keyboardInput() {
  const k = game.keys, p = game.player;
  if (!p) return;
  const x = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
  const y = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0);
  if ((x || y) && p.sitting) game.scene.standUp(p);
  p.input = isPanelOpen() || game.decorating ? null : { x, y };
}

// exits by walking: player standing on an exit tile while moving that way
function checkExits() {
  const p = game.player, sc = game.scene;
  if (!p || game.fadeDir) return;
  const tx = Math.floor(p.fx / T), ty = Math.floor(p.fy / T), ex = sc.exitAt(tx, ty);
  if (!ex) { p.exitArmed = true; return; }
  const mv = p.lastMove || { x: 0, y: 0 };
  const toward = ex.dir === 'up' ? mv.y < -0.3 : ex.dir === 'down' ? mv.y > 0.3 : false;
  if (p.moving && toward && p.input && (p.input.x || p.input.y)) game.travel(ex.to);
  if (p.exitArmed === false) return;
  // clicked path to an exit handled by pendingAction
}

// ---------- loop
let last = performance.now(), acc = 0, syncT = 0, posT = 0, slotSeen = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  requestAnimationFrame(frame);
  if (!game.scene) return;
  try {
    keyboardInput();
    acc += dt;
    while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; }
    if (!game.coveredByPanel || ++game.skip % 6 === 0) draw();
  } catch (e) {
    acc = 0;
    if (!game.loggedErr) { game.loggedErr = true; console.error('frame error', e); }
  }
}
function step(dt) {
  const sc = game.scene;
  const nowMs = game.now();
  for (const a of game.npcs.values()) if (!a.leaving) npcThink(a, dt, { scene: sc, player: game.playerById(a.playerId) || {}, latestTitle: game.latest.get(a.playerId), now: nowMs, me: game.player, meName: game.me.name });
  if (game.npcs.size > 1 || game.social?.convo) npcSocial(game.social ??= {}, [...game.npcs.values()], dt, { scene: sc, playerOf: a => game.playerById(a.playerId), latest: game.latest, cardName: id => CARD_BY_ID[id]?.name ?? 'a card', meName: game.me.name, weekly: game.me.weekly });
  for (const [owner, pet] of game.pets) petFollow(pet, owner, dt, sc);
  sc.update(dt);
  checkExits();
  sc.follow(game.player);
  updateHint();
  if (game.tapMark) { game.tapMark.t -= dt; if (game.tapMark.t <= 0) game.tapMark = null; }
  // fades & travel
  if (game.fadeDir) {
    game.fade = Math.max(0, Math.min(1, game.fade + game.fadeDir * dt * 4));
    if (game.fade >= 1 && game.pendingTravel) { const { to, from } = game.pendingTravel; game.pendingTravel = null; enterLocation(to, from); game.fadeDir = -1; }
    if (game.fade <= 0 && game.fadeDir < 0) game.fadeDir = 0;
  }
  // footsteps
  const p = game.player;
  if (p?.moving && Math.floor(p.animT) !== p._lastStep && Math.floor(p.animT) % 2 === 0) { p._lastStep = Math.floor(p.animT); sfx('step'); }
  // periodic sync
  syncT += dt; posT += dt;
  if (posT > 20) { posT = 0; api.setLocation(game.locId, { x: p.fx, y: p.fy }).catch(() => {}); }
  if (syncT > 15) { syncT = 0; poll(); }
  const slot = Math.floor(nowMs / SLOT_MS);
  if (slot !== slotSeen) { slotSeen = slot; if (game.scene) populateNpcs(); }
}

async function poll() {
  try {
    const [notes] = await Promise.all([api.notes(), game.refreshWorld()]);
    await game.refreshMe();
    populateNpcs();
    for (const n of notes) {
      if (n.kind === 'unlock') game.showUnlocks([n.item]);
      if (n.kind === 'weekly_draw') { const who = game.playerById(n.from)?.name || 'Someone'; toast({ title: `${who} drew for the Coven Spread`, text: `${CARD_BY_ID[n.card]?.name ?? 'A card'} is on the cloth${game.me.weekly?.drawn ? '' : '. Your turn? The Tea Room table'}.` }); }
      if (n.kind === 'weekly_done') { sfx('post'); toast({ title: 'The Coven Spread is complete ✦', text: `Everyone has drawn. +${n.gift} ◆` }); }
      if (n.kind === 'comment') {
        const who = game.playerById(n.from)?.name || 'Someone';
        sfx('pop');
        toast({ title: `${who} commented`, text: `on “${n.title}”${n.gift ? ` · +${n.gift} ◆` : ''}` });
        game.unreadComments = (game.unreadComments || 0) + 1; renderHud();
      }
    }
    const night = game.isNight();
    if (night !== game.scene.night) { game.scene.night = night; }
    if (game.offline) { game.offline = false; renderHud(); toast({ title: 'Reconnected ✦' }); }
  } catch (e) {
    if (e.status === 401) location.reload();
    else if (!e.status && !game.offline) { game.offline = true; renderHud(); }
  }
}

function draw() {
  const sc = game.scene, S = game.scale;
  lg.fillStyle = '#1d1626'; lg.fillRect(0, 0, lowW, lowH);
  sc.render(lg);
  if (game.tapMark) { const s = sc.screenOf(game.tapMark.x, game.tapMark.y); lg.strokeStyle = `rgba(255,232,168,${game.tapMark.t * 1.6})`; lg.strokeRect(Math.round(s.x - 5) + 0.5, Math.round(s.y - 3) + 0.5, 10, 6); }
  if (game.decorating) game.decorating.drawLow?.(lg);
  g2.imageSmoothingEnabled = false;
  g2.fillStyle = '#140e1a'; g2.fillRect(0, 0, canvas.width, canvas.height);
  g2.drawImage(low, game.offX, game.offY, lowW * S, lowH * S);
  drawOverlay();
  if (game.fade > 0) { g2.fillStyle = `rgba(20,14,26,${game.fade})`; g2.fillRect(0, 0, canvas.width, canvas.height); }
}

function drawOverlay() {
  const sc = game.scene, S = game.scale, dpr = window.devicePixelRatio || 1;
  const fs = Math.max(11 * dpr, Math.round(S * 5.2));
  g2.font = `600 ${fs}px "Pixelify Sans", system-ui, sans-serif`;
  g2.textAlign = 'center'; g2.textBaseline = 'bottom';
  const sx = x => game.offX + x * S, sy = y => game.offY + y * S;
  const label = (text, x, y, { bg = 'rgba(29,22,38,0.88)', fg = '#f4ead2', border = '#140e1a', dot = null } = {}) => {
    const w = g2.measureText(text).width + fs * 0.9 + (dot ? fs * 0.8 : 0), hgt = fs * 1.45;
    const bx = Math.round(x - w / 2), by = Math.round(y - hgt);
    g2.fillStyle = border; g2.fillRect(bx - 2, by - 2, w + 4, hgt + 4);
    g2.fillStyle = bg; g2.fillRect(bx, by, w, hgt);
    if (dot) { g2.fillStyle = dot; g2.fillRect(bx + fs * 0.45, by + hgt / 2 - fs * 0.18, fs * 0.36, fs * 0.36); }
    g2.fillStyle = fg; g2.fillText(text, x + (dot ? fs * 0.4 : 0), by + hgt - fs * 0.22);
  };
  // door nameplates
  const small = Math.max(10 * dpr, Math.round(S * 4.2));
  g2.font = `600 ${small}px "Pixelify Sans", system-ui, sans-serif`;
  for (const it of sc.items) if (it.wall && it.label && it._box) {
    const tw = g2.measureText(it.label).width + small * 0.8, th = small * 1.3, x = sx(it._box.x + it._box.w / 2), y = sy(it._box.y) - 2 * S;
    g2.fillStyle = '#2a1d33'; g2.fillRect(Math.round(x - tw / 2) - S, Math.round(y - th) - S, tw + 2 * S, th + 2 * S);
    g2.fillStyle = '#e6b84a'; g2.fillRect(Math.round(x - tw / 2), Math.round(y - th), tw, th);
    g2.fillStyle = '#2a1d33'; g2.fillText(it.label, x, y - small * 0.18);
  }
  g2.font = `600 ${fs}px "Pixelify Sans", system-ui, sans-serif`;
  const now = game.now();
  for (const a of sc.actors) {
    if (a.kind === 'pet' || !a._box) continue;
    const cx = sx(a._box.x + a._box.w / 2), top = sy(a._box.y - 1);
    if (a.bubble) {
      const txt = a.bubble.text.length > 42 ? a.bubble.text.slice(0, 40) + '…' : a.bubble.text;
      label(txt, cx, top - fs * 0.2, { bg: '#f4ead2', fg: '#2a1d33', border: '#2a1d33' });
      g2.fillStyle = '#f4ead2'; g2.fillRect(cx - S, top - fs * 0.2 + 1, S * 2, S * 1.5);
    } else if (a.kind === 'npc' && (game.hover?.actor === a || game.showNames)) {
      const p = game.playerById(a.playerId);
      label(a.name, cx, top - fs * 0.2, { dot: p && isOnline(p, now) ? '#7fd8a0' : '#8a7a9a' });
    }
  }
  if (game.hover && !game.hover.actor) {
    const hv = game.hover;
    let x, y;
    if (hv.item?._box) { x = sx(hv.item._box.x + hv.item._box.w / 2); y = sy(hv.item._box.y - 2); }
    else if (hv.exit) { const s = sc.screenOf(hv.exit.x * T + 8, hv.exit.dir === 'up' ? -6 : hv.exit.y * T); x = sx(s.x); y = sy(s.y); }
    if (x != null) label(hv.text, x, y, { bg: 'rgba(29,22,38,0.92)', fg: '#ffe08a' });
  }
}

// ---------- HUD
function renderHud() {
  const hud = document.getElementById('hud');
  if (!game.me || !game.scene) return;
  hud.hidden = false;
  const inOwnRoom = game.locId === `room:${game.me.id}`;
  // stable ids so focus survives HUD re-renders even when a label or badge changes
  const btn = (label, onclick, cls = '', id = null) => h('button', { id, class: `btn ${cls}`, onclick: () => { unlockAudio(); startMusic(); sfx('click'); onclick(); } }, label);
  const placeName = locationName(game.locId, game.players);
  const here = [...game.npcs.values()].length;
  const unread = game.unread();
  if (inOwnRoom) store.set('coven.visitedHome', '1');
  const steps = [
    ['Make your witch', game.me.createdAvatar],
    ['Find your room (the Hall)', store.get('coven.visitedHome')],
    ["Draw a card of the day", game.me.stats.daily > 0],
    ['Post your first reading', game.me.stats.readings > 0],
    ["Comment on a friend's reading", game.me.stats.comments > 0],
    ['Decorate your room', store.get('coven.decorated')],
  ];
  const showSteps = !store.get('coven.stepsDone') && steps.some(s => !s[1]);
  if (!steps.some(s => !s[1]) && !store.get('coven.stepsDone')) { store.set('coven.stepsDone', '1'); setTimeout(() => toast({ title: 'All settled in ✦', text: 'You know your way around the house now.' }), 300); }
  const doneN = steps.filter(x => x[1]).length;
  document.body.classList.toggle('decorating', !!game.decorating);
  const checklist = showSteps && !game.decorating ? h('div', { class: `steps${game.stepsOpen ? ' open' : ''}` },
    h('button', { class: 'steps-head', 'aria-expanded': String(!!game.stepsOpen), 'aria-label': `Getting started, ${doneN} of ${steps.length} done`, onclick: () => { game.stepsOpen = !game.stepsOpen; sfx('click'); renderHud(); } },
      h('b', { class: 'px' }, game.stepsOpen ? `Getting started ${doneN}/${steps.length}` : `✦ ${doneN}/${steps.length}`), h('span', {}, game.stepsOpen ? '▴' : '▾')),
    game.stepsOpen ? steps.map(([t, ok]) => h('div', { class: ok ? 'done' : '' }, ok ? '✓ ' : '○ ', t)) : null,
    game.stepsOpen ? h('button', { class: 'btn ghost small', style: { minHeight: '30px', marginTop: '4px' }, onclick: () => { store.set('coven.stepsDone', '1'); renderHud(); } }, 'Hide this') : null) : null;
  const parts = [
    h('div', { class: 'hud-top' },
      h('div', { class: 'stack', style: { gap: '6px' } },
        h('button', { id: 'hud-place', class: 'place btn', onclick: () => { sfx('click'); openMap(game); }, title: 'Map', 'aria-label': `${placeName}. ${here ? `Here: ${[...game.npcs.values()].map(a => a.name).join(', ')}.` : 'Nobody else here.'} Open map.` }, placeName, here ? h('small', {}, `${here} here`) : null),
        game.offline ? h('div', { class: 'place', style: { fontSize: '14px', color: '#f0b07a' } }, 'reconnecting to the house…') : null),
      h('div', { class: 'stack', style: { gap: '6px', justifyItems: 'end' } },
        h('div', { class: 'row' },
          h('button', { id: 'hud-today', class: `btn small today${game.me.daily ? '' : ' glow'}`, 'aria-label': game.me.daily ? 'Card of the day (drawn)' : 'Card of the day: not drawn yet', title: 'Card of the day', onclick: () => { sfx('click'); openDaily(game); } }, '🂠', h('span', { class: 'today-lbl' }, game.me.daily ? ' Today' : ' Draw')),
          h('div', { class: 'stones', title: 'Moonstones', 'aria-label': `${game.me.moonstones} Moonstones` }, h('span', { class: 'gem' }), String(game.me.moonstones)),
          h('button', { id: 'hud-menu', class: 'btn small', 'aria-label': 'Settings', onclick: () => openSettings(game) }, '☰')),
        checklist)),
    game.decorating ? null : h('nav', { class: 'hud-bar' },
      btn('✦ New reading', () => openNewReading(game), `new${game.me.stats.readings ? '' : ' pulse'}`, 'hud-new'),
      btn(h('span', {}, 'Readings ', (game.unreadComments || 0) + unread ? h('span', { class: 'badge' }, (game.unreadComments || 0) + unread > 9 ? '9+' : String((game.unreadComments || 0) + unread)) : game.me.nudges ? h('span', { class: 'badge soft', title: 'A past reading is waiting for a follow-up' }, '✎') : null), () => { game.unreadComments = 0; game.markRead(); openFeed(game, {}); }, '', 'hud-readings'),
      btn('Wardrobe', () => openCreator(game, {}), '', 'hud-wardrobe'),
      inOwnRoom ? btn('Decorate', () => startDecorate(game), '', 'hud-home') : btn('Go home', () => goHome(), '', 'hud-home'),
      btn('Shop', () => openShop(game), '', 'hud-shop'),
      btn('Deck', () => openCollection(game), '', 'hud-deck')),
  ];
  keepFocus(hud, () => hud.replaceChildren(...parts.filter(Boolean)));

}
game.renderHud = renderHud;
function goHome() {
  const home = `room:${game.me.id}`;
  if (game.locId === home) return;
  game.travel(home, 'hall');
}
game.goHome = goHome;
game.goTo = id => { if (id !== game.locId) game.travel(id, id.startsWith('room:') ? 'hall' : 'courtyard'); };

// ---------- boot
async function boot() {
  resize();
  requestAnimationFrame(frame);
  try { await document.fonts?.load('600 16px "Pixelify Sans"'); } catch {}
  let me;
  try { me = await api.me(); } catch (e) {
    document.getElementById('boot').classList.add('gone');
    if (e.status === 401) return showLogin(game, () => location.reload());
    document.getElementById('boot').querySelector('p').textContent = 'The house is closed right now. Try again soon.';
    document.getElementById('boot').classList.remove('gone');
    return;
  }
  game.me = me;
  await game.refreshWorld();
  enterLocation(me.location || 'courtyard', null, { instant: true });
  document.getElementById('boot').classList.add('gone');
  slotSeen = Math.floor(game.now() / SLOT_MS);
  if (!me.createdAvatar) openCreator(game, { first: true });
  if (params.get('open')) runDebugOpen(params.get('open'));
  game.ready = true;
}
function runDebugOpen(what) {
  const [k, arg] = what.split(':');
  ({ feed: () => openFeed(game, {}), new: () => openNewReading(game), shop: () => openShop(game), wardrobe: () => openCreator(game, {}),
    deck: () => openCollection(game), daily: () => openDaily(game), journal: () => openJournal(game, Number(arg) || game.me.id), weekly: () => openWeekly(game, { week: arg || null }), welcome: () => openWelcome(game), card: () => CARD_BY_ID[arg] ? openCardHistory(game, arg) : toast({ title: 'No such card', text: String(arg).slice(0, 40) }), map: () => openMap(game), decorate: () => startDecorate(game), reading: () => openReading(game, Number(arg)),
    profile: () => openProfile(game, game.players.find(p => p.id !== game.me.id)) })[k]?.();
}
boot();

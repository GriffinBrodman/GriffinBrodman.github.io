// Decorate mode for your own room: pick from the drawer, place with a click, click placed things
// to pick them up again, R to flip, Undo, Save. Validated live with the same rules as the server.
import { h, fill, keepFocus, picFit, toast, confirmBox } from './dom.js';
import { api } from '../api.js';
import { ITEMS, ITEM_BY_ID } from '../shared/catalog.js';
import { validateRoom, ROOM } from '../shared/economy.js';
import { itemIcon } from '../art/furniture.js';
import { playerRoom } from '../world/locations.js';
import { sfx } from '../engine/audio.js';
import { T } from '../world/scene.js';

const TABS = [['floor', 'Furniture'], ['rug', 'Rugs'], ['wall', 'Wall'], ['wallpaper', 'Wallpaper'], ['flooring', 'Floors']];

export function startDecorate(game) {
  if (game.locId !== `room:${game.me.id}`) return;
  const scene = game.scene;
  const original = structuredClone(game.me.room);
  let room = structuredClone(original);
  const undo = [];
  let tab = 'floor', carrying = null, flip = false, dirty = false, confirming = false;
  const inv = new Map(Object.entries(game.me.inventory));

  const used = id => room.items.filter(i => i.id === id).length + (carrying?.id === id ? 1 : 0);
  const left = id => (inv.get(id) || 0) - used(id);
  const snapshot = () => { undo.push(JSON.stringify(room)); if (undo.length > 100) undo.shift(); };

  function applyToScene() {
    const loc = playerRoom({ ...game.me, room });
    scene.loc = loc; scene.items = []; scene.rebuild();
    // keep everyone out of furniture
    for (const a of scene.actors) if (!a.sitting && scene.isBlocked(Math.floor(a.fx / T), Math.floor(a.fy / T))) { const t = scene.nearestFree(Math.floor(a.fx / T), Math.floor(a.fy / T)); a.fx = t.x * T + 8; a.fy = t.y * T + 10; }
  }

  const drawer = h('div', { class: 'drawer' });
  const status = h('span', { class: 'small muted' });
  const live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
  document.body.append(live);
  function renderDrawer() {
    const list = ITEMS.filter(i => i.kind === tab && inv.get(i.id)).sort((a, b) => (left(b.id) > 0) - (left(a.id) > 0));
    const isSurface = tab === 'wallpaper' || tab === 'flooring';
    keepFocus(drawer, () => fill(drawer, 
      h('div', { class: 'row', style: { justifyContent: 'space-between' } },
        h('div', { class: 'chips' }, TABS.map(([k, n]) => h('button', { class: `chip${tab === k ? ' on' : ''}`, onclick: () => { tab = k; sfx('click'); renderDrawer(); } }, n))),
        h('div', { class: 'row' }, status,
          h('button', { class: 'btn small', onclick: doFlip, title: 'Flip (R)' }, '⇋ Flip'),
          h('button', { class: 'btn small', onclick: doUndo, disabled: !undo.length, title: 'Undo (Ctrl+Z)' }, '↶ Undo'),
          h('button', { class: 'btn small ghost', onclick: cancel }, 'Cancel'),
          h('button', { class: 'btn small primary', onclick: save }, 'Save room'))),
      list.length ? h('div', { class: 'grid' }, list.map(it => {
        const n = isSurface ? null : left(it.id);
        const sel = isSurface ? room[tab] === it.id : carrying?.id === it.id;
        return h('button', { id: `tile-${it.id}`, class: `tile${sel ? ' sel' : ''}${n === 0 ? ' locked' : ''}`, title: it.name, 'aria-disabled': n === 0 ? 'true' : null, 'aria-pressed': isSurface ? String(sel) : null, 'aria-label': `${it.name}${n != null ? `, ${n} left${n === 0 ? ', all placed' : ''}` : sel ? ', in use' : ''}`, onclick: () => choose(it) },
          n != null ? h('span', { class: 'count' }, `${n} left`) : null, picFit(itemIcon(it.id), 52), h('span', { class: 'nm' }, it.name));
      })) : h('p', { class: 'muted small' }, 'Nothing of this kind yet. Visit the shop, or unlock some by reading!')));
    const tap = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click';
    status.textContent = carrying ? `Placing ${ITEM_BY_ID[carrying.id].name}. ${tap} the room to put it down${tap === 'Tap' ? '' : ', Esc to put it away'}.` : `${tap} something in your room to move it, or pick from below.`;
  }

  function choose(it) {
    if (it.kind === 'wallpaper' || it.kind === 'flooring') {
      if (room[it.kind] === it.id) return;
      snapshot(); room[it.kind] = it.id; dirty = true; sfx('place'); applyToScene(); renderDrawer(); return;
    }
    if (carrying?.id === it.id) { if (carrying.from) store(); else { carrying = null; scene.ghost = null; renderDrawer(); } return; }
    if (left(it.id) <= 0 && carrying?.id !== it.id) { sfx('error'); toast({ title: 'All placed', text: `Every ${it.name} you own is already in the room. Click one to move it.` }); return; }
    if (carrying?.from) putBack();
    carrying = { id: it.id }; flip = false; sfx('pickup'); renderDrawer();
    live.textContent = `Carrying ${it.name}. Move the cursor with the arrows or mouse, Enter or click places it, Esc puts it back.`;
  }
  function putBack() { // return a picked-up item to where it was
    if (carrying?.from) room.items.push(carrying.from);
    carrying = null; scene.ghost = null;
  }

  function cellAt(p) {
    if (!carrying) return null;
    const it = ITEM_BY_ID[carrying.id];
    const wall = it.kind === 'wall';
    const fx = p.x - scene.ox, fy = p.y - (wall ? scene.oy : scene.floorTop);
    const x = Math.round(fx / T - it.w / 2), y = Math.round(fy / T - it.h / 2);
    return { x: Math.max(0, Math.min(ROOM.W - it.w, x)), y: Math.max(0, Math.min((wall ? ROOM.WALL_H : ROOM.H) - it.h, y)), wall };
  }
  function validAt(c) {
    const it = ITEM_BY_ID[carrying.id];
    const test = { ...room, items: [...room.items, { id: it.id, x: c.x, y: c.y, flip, ...(c.wall ? { wall: true } : {}) }] };
    try { validateRoom(test, inv); } catch (e) { return e.message; }
    return null;
  }

  // keyboard cursor, in tiles; y < 0 means the back wall band
  const kc = { x: 6, y: 3, on: false };
  const kcPoint = () => ({ x: scene.ox + kc.x * T + 8, y: scene.floorTop + kc.y * T + 8 });
  function kcShow() {
    kc.on = true;
    scene.cursor = { x: kc.x, y: kc.y };
    const p = kcPoint();
    ctl.pointerMove(p, true);
    if (!carrying) {
      const hit = scene.pick(p.x, p.y);
      const it = kc.target || (hit?.type === 'item' || (hit?.type === 'wall' && hit.item) ? hit.item : hit?.rug);
      if (kc.target) scene.highlight = scene.items.find(s => s.id === kc.target.id && s.x === kc.target.x && s.y === kc.target.y && !!s.wall === !!kc.target.wall) || null;
      status.textContent = it ? `${ITEM_BY_ID[it.id].name}: Enter to pick up. Arrows move, Tab jumps between things.` : 'Arrows move the cursor. Tab jumps between furniture, Enter picks up.';
    } else if (!status.textContent.startsWith("Can't")) status.textContent = `Placing ${ITEM_BY_ID[carrying.id].name}: arrows move, Enter places, R flips, Esc puts it back.`;
    if (live.textContent !== status.textContent) live.textContent = status.textContent; // don't repeat the same announcement
  }
  const ctl = {
    pointerMove(p, fromKey = false) {
      if (fromKey !== true) { kc.on = false; kc.target = null; scene.cursor = null; }
      if (!carrying) { const hit = scene.pick(p.x, p.y); scene.highlight = hit?.type === 'item' || (hit?.type === 'wall' && hit.item) ? hit.item : hit?.rug || null; return; }
      const c = cellAt(p);
      const why = validAt(c);
      scene.ghost = { id: carrying.id, x: c.x, y: c.y, flip, valid: !why };
      scene.highlight = null;
      status.textContent = why ? `Can't place here: ${why}` : `Placing ${ITEM_BY_ID[carrying.id].name}. Click to put it down.`;
    },
    pointerDown(p, e) {
      if (carrying) {
        ctl.pointerMove(p);
        const c = cellAt(p), why = validAt(c);
        if (why) { sfx('error'); return; }
        if (!carrying.from) snapshot(); // a move was already snapshotted at pick-up
        room.items.push({ id: carrying.id, x: c.x, y: c.y, flip, ...(c.wall ? { wall: true } : {}) });
        const again = e?.shiftKey && left(carrying.id) > 0 && !carrying.from ? carrying.id : null;
        const placed = ITEM_BY_ID[room.items.at(-1).id];
        carrying = again ? { id: again } : null; scene.ghost = null; dirty = true; sfx('place');
        applyToScene(); renderDrawer();
        scene.emit(scene.ox + (c.x + placed.w / 2) * T, (c.wall ? scene.oy : scene.floorTop) + (c.y + placed.h) * T - 2, 'dust', 12);
        return;
      }
      const hit = scene.pick(p.x, p.y);
      const target = (kc.on && kc.target) || (hit?.type === 'item' || hit?.type === 'wall' ? hit.item : hit?.rug);
      if (!target) return;
      kc.target = null;
      const idx = room.items.findIndex(i => i.id === target.id && i.x === target.x && i.y === target.y && !!i.wall === !!target.wall);
      if (idx < 0) return;
      snapshot();
      const [from] = room.items.splice(idx, 1);
      carrying = { id: from.id, from }; flip = from.flip; dirty = true; sfx('pickup');
      scene.highlight = null; applyToScene(); renderDrawer(); ctl.pointerMove(p);
    },
    key(e) {
      if (confirming) return;
      const onButton = e.target?.closest?.('button');
      const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (arrows[e.key]) {
        e.preventDefault();
        const [dx, dy] = arrows[e.key];
        kc.target = null;
        kc.x = Math.max(0, Math.min(scene.W - 1, kc.x + dx)); kc.y = Math.max(-scene.loc.wallH, Math.min(scene.H - 1, kc.y + dy));
        kcShow(); return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && !onButton && kc.on) { e.preventDefault(); ctl.pointerDown(kcPoint(), e); kcShow(); return; }
      if (e.key === 'Tab' && !onButton && !carrying && room.items.length) {
        e.preventDefault();
        const list = room.items.filter(i => !ITEM_BY_ID[i.id]?.fixed);
        if (!list.length) return;
        kc.i = ((kc.i ?? -1) + (e.shiftKey ? -1 : 1) + list.length) % list.length;
        const it = list[kc.i], meta = ITEM_BY_ID[it.id];
        kc.target = it;
        kc.x = it.x + Math.floor(meta.w / 2); kc.y = it.wall ? it.y - scene.loc.wallH + Math.floor(meta.h / 2) : it.y + meta.h - 1;
        kcShow(); return;
      }
      if (e.key === 'Escape') { if (carrying) { if (carrying.from) putBack(); else { carrying = null; scene.ghost = null; } applyToScene(); renderDrawer(); } else cancel(); }
      else if (e.key.toLowerCase() === 'r') doFlip();
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') doUndo();
      else if ((e.key === 'Delete' || e.key === 'Backspace') && carrying) { store(); }
    },
  };
  function store() {
    if (!carrying) return;
    if (carrying.id === 'table_tarot') { sfx('error'); toast({ title: 'Your reading table stays', text: 'Friends visit it to see your readings. You can move it anywhere, though.' }); return; }
    carrying = null; scene.ghost = null; sfx('close'); applyToScene(); renderDrawer();
  }
  function doFlip() { flip = !flip; sfx('flip'); if (scene.ghost) scene.ghost.flip = flip; }
  function doUndo() {
    if (!undo.length) return;
    room = JSON.parse(undo.pop()); carrying = null; scene.ghost = null; sfx('close'); applyToScene(); renderDrawer();
  }
  async function save() {
    if (carrying?.from) putBack();
    carrying = null; scene.ghost = null;
    try {
      game.me.room = await api.saveRoom(room);
      const meP = game.players.find(p => p.id === game.me.id); if (meP) meP.room = game.me.room;
      game.store?.set('coven.decorated', '1');
      sfx('post'); toast({ title: 'Room saved ✦', text: 'Friends will see it next time they visit.' });
      end();
    } catch (e) { sfx('error'); toast({ title: 'Could not save', text: e.message }); }
  }
  async function cancel() {
    if (confirming) return;
    confirming = true;
    const ok = !dirty || await confirmBox('Leave without saving?', 'Your changes to the room will be lost.', 'Discard changes');
    confirming = false;
    if (!ok) return;
    room = original; applyToScene(); end();
  }
  function end() {
    scene.editing = false; scene.ghost = null; scene.highlight = null; scene.cursor = null; live.remove();
    drawer.remove(); game.decorating = null; game.insetBottom = 0; game.resize(); game.renderHud();
    removeEventListener('keydown', storeKey, true);
  }
  // a "store" drop zone: dragging/clicking the drawer while carrying puts the item away
  drawer.addEventListener('pointerdown', e => { if (carrying && e.target === drawer) store(); });
  const storeKey = e => { if (game.decorating && e.key === 'Escape') e.stopPropagation(); };

  game.decorating = ctl;
  scene.editing = true;
  game.player.path = null; game.player.input = null;
  document.body.append(drawer);
  game.renderHud();
  renderDrawer();
  game.insetBottom = drawer.offsetHeight; game.resize();
  const touch = matchMedia('(pointer: coarse)').matches;
  toast({ title: 'Decorating', text: touch ? 'Tap furniture to pick it up, then tap where it goes. New things are in the drawer below.' : 'Click furniture to move it. Pick new things from the drawer. R flips, Shift-click places several. Keyboard: arrows, Tab and Enter.', ms: 6000 });
}

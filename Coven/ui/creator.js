// Character creator (first visit) and wardrobe (later). Same panel.
import { h, pic, panel, closePanel, toast } from './dom.js';
import { api } from '../api.js';
import { characterSprite, SKIN, HAIR, EYE, CHAR_W, CHAR_H } from '../art/character.js';
import { HAIR_STYLES, EYE_STYLES } from '../shared/economy.js';
import { ITEMS, ITEM_BY_ID, CLOTHING_SLOTS, isClothing } from '../shared/catalog.js';
import { sfx } from '../engine/audio.js';
import { openWelcome } from './daily.js';

const SLOT_NAMES = { hat: 'Hat', top: 'Top', bottom: 'Bottom', outfit: 'Outfit', shoes: 'Shoes', acc: 'Accessory', cloak: 'Cloak' };
const HAIR_NAMES = { bob: 'Bob', long: 'Long', bun: 'Bun', pixie: 'Pixie', braids: 'Braids', curly: 'Curly', wavy: 'Wavy', shaved: 'Buzzed', twintails: 'Twintails', mohawk: 'Mohawk' };

export function openCreator(game, { first = false } = {}) {
  const av = { ...game.me.avatar };
  const owned = new Set(Object.keys(game.me.inventory));
  let dir = 0, tab = first ? 'body' : 'clothes';
  const dirs = [['down', 0], ['side', 0], ['up', 0], ['down', 1], ['side', 1]];
  const prev = h('canvas', { width: CHAR_W * 6, height: CHAR_H * 6 });
  const draw = () => { const g = prev.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, prev.width, prev.height); g.drawImage(characterSprite(av, dirs[dir][0], dirs[dir][1]), 0, 0, prev.width, prev.height); };
  const spin = setInterval(() => { dir = (dir + 1) % dirs.length; draw(); }, 900);
  const err = h('div', { class: 'err' });

  const swatches = (list, key) => h('div', { class: 'swatches' }, list.map((c, i) => h('button', {
    class: `swatch${av[key] === i ? ' on' : ''}`, style: { background: c }, 'aria-label': `${key} ${i + 1}`,
    onclick: () => { av[key] = i; sfx('click'); render(); },
  })));
  const chips = (list, key, names = {}) => h('div', { class: 'chips' }, list.map(v => h('button', {
    class: `chip${av[key] === v ? ' on' : ''}`, onclick: () => { av[key] = v; sfx('click'); render(); },
  }, names[v] || v[0].toUpperCase() + v.slice(1))));

  function bodyTab() {
    return h('div', { class: 'stack' },
      h('h3', {}, 'Skin'), swatches(SKIN, 'skin'),
      h('h3', {}, 'Hair'), chips(HAIR_STYLES, 'hair', HAIR_NAMES), swatches(HAIR, 'hairColor'),
      h('h3', {}, 'Eyes'), chips(EYE_STYLES, 'eyes'), swatches(EYE, 'eyeColor'));
  }
  function clothesTab() {
    return h('div', { class: 'stack' }, CLOTHING_SLOTS.map(slot => {
      const items = ITEMS.filter(i => i.kind === slot);
      const mine = items.filter(i => owned.has(i.id));
      const locked = items.length - mine.length;
      return h('div', {}, h('h3', { style: { marginBottom: '6px' } }, SLOT_NAMES[slot]),
        h('div', { class: 'chips' },
          slot === 'outfit' || slot === 'hat' || slot === 'acc' || slot === 'cloak' ? h('button', { class: `chip${!av[slot] ? ' on' : ''}`, onclick: () => { av[slot] = null; if (slot === 'outfit') { av.top ||= mine0('top'); av.bottom ||= mine0('bottom'); } render(); } }, 'None') : null,
          mine.map(it => h('button', {
            class: `chip${av[slot] === it.id ? ' on' : ''}`,
            onclick: () => {
              sfx('click'); av[slot] = it.id;
              if (slot === 'outfit') { av.top = null; av.bottom = null; }
              if (slot === 'top' || slot === 'bottom') { av.outfit = null; av.top ||= mine0('top'); av.bottom ||= mine0('bottom'); }
              render();
            },
          }, it.name)),
          locked ? h('span', { class: 'muted small' }, `+${locked} more to find in the shop or unlock`) : null));
    }));
  }
  function mine0(slot) { return ITEMS.find(i => i.kind === slot && owned.has(i.id))?.id || null; }

  const tabs = () => h('div', { class: 'tabs' },
    h('button', { class: `chip${tab === 'body' ? ' on' : ''}`, onclick: () => { tab = 'body'; render(); } }, 'Body & hair'),
    h('button', { class: `chip${tab === 'clothes' ? ' on' : ''}`, onclick: () => { tab = 'clothes'; render(); } }, 'Clothes'));

  const p = panel({
    id: 'creator', title: first ? 'Who are you?' : 'Wardrobe', wide: true, dismissable: !first,
    onClose: () => clearInterval(spin),
  });
  function render() {
    draw();
    p.setBody(h('div', { class: 'creator' },
      h('div', { class: 'preview' }, prev, h('button', { class: 'btn small ghost', onclick: () => { dir = (dir + 1) % dirs.length; draw(); } }, '↻ turn')),
      h('div', {}, first ? h('p', { class: 'muted', style: { marginTop: 0 } }, `Welcome, ${game.me.name}. Make yourself a witch. You can change all of this later in your wardrobe.`) : null, tabs(), tab === 'body' ? bodyTab() : clothesTab())));
  }
  const save = h('button', { class: 'btn primary', onclick: async () => {
    save.disabled = true; err.textContent = '';
    try {
      game.me.avatar = await api.saveAvatar(av);
      game.me.createdAvatar = true;
      if (game.player) game.player.avatar = game.me.avatar;
      sfx('post');
      closePanel();
      if (!first) toast({ title: 'Look saved ✦', text: 'Friends will see it next time they look.' });
      if (first) setTimeout(() => openWelcome(game), 250);
    } catch (e) { err.textContent = e.message; save.disabled = false; sfx('error'); }
  } }, first ? 'This is me' : 'Save look');
  const pickOne = a => a[Math.random() * a.length | 0];
  const rand = h('button', { class: 'btn ghost', title: 'Shuffle what is on this tab', onclick: () => {
    if (tab === 'body') {
      av.skin = Math.random() * SKIN.length | 0; av.hairColor = Math.random() * HAIR.length | 0; av.eyeColor = Math.random() * EYE.length | 0;
      av.hair = pickOne(HAIR_STYLES); av.eyes = pickOne(EYE_STYLES);
    } else {
      // only clothes you own; each slot sometimes left empty
      const owned = ITEMS.filter(i => isClothing(i) && game.me.inventory[i.id]);
      for (const slot of CLOTHING_SLOTS) { const opts = owned.filter(i => i.kind === slot); av[slot] = opts.length && Math.random() < (slot === 'acc' || slot === 'cloak' || slot === 'hat' ? 0.5 : 0.9) ? pickOne(opts).id : null; }
      if (av.outfit && Math.random() < 0.5) av.outfit = null;
      if (av.outfit) { av.top = null; av.bottom = null; }
    }
    sfx('card'); render();
  } }, 'Surprise me');
  p.setFoot(err, rand, save);
  render();
}

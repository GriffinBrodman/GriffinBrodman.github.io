// The shop: decor and clothing for Moonstones. Also lists unlockable items with their requirements.
import { h, pic, picFit, panel, toast, confirmBox } from './dom.js';
import { api } from '../api.js';
import { ITEMS, isClothing } from '../shared/catalog.js';
import { ruleProgress } from '../shared/economy.js';
import { itemIcon } from '../art/furniture.js';
import { characterSprite } from '../art/character.js';
import { sfx } from '../engine/audio.js';

const KIND_NAMES = { floor: 'Furniture', rug: 'Rugs', wall: 'Wall', wallpaper: 'Wallpaper', flooring: 'Floors', hat: 'Hats', top: 'Tops', bottom: 'Bottoms', outfit: 'Outfits', shoes: 'Shoes', acc: 'Accessories', cloak: 'Cloaks' };
export function itemPreview(game, it, box = 56) {
  if (isClothing(it)) {
    const av = { ...game.me.avatar, [it.kind]: it.id };
    if (it.kind === 'outfit') { av.top = null; av.bottom = null; }
    if (it.kind === 'top' || it.kind === 'bottom') av.outfit = null;
    return pic(characterSprite(av, 'down', 0), box >= 56 ? 3 : 2);
  }
  return picFit(itemIcon(it.id), box);
}

export function openShop(game, { tab = 'decor' } = {}) {
  const p = panel({ id: 'shop', title: 'The Shop', wide: true });
  const stats = () => ({ ...game.me.stats, cards: new Set(game.me.stats.cards) });
  function render() {
    const inv = game.me.inventory;
    const pool = ITEMS.filter(i => (tab === 'decor' ? !isClothing(i) : tab === 'clothes' ? isClothing(i) : !!i.unlock) && !i.fixed);
    const forSale = pool.filter(i => i.price != null);
    const unlocks = pool.filter(i => i.unlock);
    const tile = it => {
      const owned = inv[it.id] || 0;
      const single = isClothing(it) || it.kind === 'wallpaper' || it.kind === 'flooring';
      const canAfford = game.me.moonstones >= it.price;
      return h('button', { class: `tile${!canAfford && !(single && owned) ? ' locked' : ''}`, title: it.name, onclick: () => buy(it, single && owned) },
        owned ? h('span', { class: 'count' }, single ? '✓' : `×${owned}`) : null,
        itemPreview(game, it, 80), h('span', { class: 'nm' }, it.name), h('span', { class: 'price' }, single && owned ? 'owned' : `◆ ${it.price}`));
    };
    const lockTile = it => {
      const pr = ruleProgress(it.unlock, stats()), have = inv[it.id];
      return h('div', { class: `unlock-row${have ? ' done' : ''}` }, itemPreview(game, it, 40),
        h('div', {}, h('div', { class: 'px' }, it.name, h('span', { class: 'muted small' }, ` · ${KIND_NAMES[it.kind]}`)), h('div', { class: 'small muted' }, pr.label), h('div', { class: 'progress' }, h('i', { style: { width: `${(pr.have / pr.need) * 100}%` } }))),
        h('span', { class: 'px small' }, have ? '✓ yours' : `${pr.have}/${pr.need}`));
    };
    p.setBody(
      h('div', { class: 'tabs' }, [['decor', 'Decor'], ['clothes', 'Clothes'], ['unlocks', 'Unlockables']].map(([id, n]) => h('button', { class: `chip${tab === id ? ' on' : ''}`, onclick: () => { tab = id; sfx('click'); render(); } }, n))),
      tab === 'unlocks'
        ? h('div', { class: 'stack' }, h('p', { class: 'muted small', style: { margin: 0 } }, 'These can’t be bought. Earn them by reading, pulling particular cards, and commenting on friends’ readings.'), unlocks.sort((a, b) => !!game.me.inventory[a.id] - !!game.me.inventory[b.id]).map(lockTile))
        : h('div', { class: 'stack' }, h('p', { class: 'muted small', style: { margin: 0 } }, `You have ◆${game.me.moonstones}. Earn more: post a reading (+15) or comment on a friend’s (+5).`),
          ...groupBy(forSale, i => i.kind).map(([k, list]) => h('div', {}, h('h3', { style: { margin: '6px 0' } }, KIND_NAMES[k]), h('div', { class: 'grid' }, list.map(tile)))),
          unlocks.length ? h('div', {}, h('h3', { style: { margin: '6px 0' } }, 'Earned, not sold'), h('div', { class: 'stack' }, unlocks.map(lockTile))) : null));
  }
  async function buy(it, owned) {
    if (owned) { toast({ title: `You already own ${it.name}` }); return; }
    if (game.me.moonstones < it.price) { sfx('error'); toast({ title: 'Not enough Moonstones', text: `${it.name} costs ◆${it.price}. You have ◆${game.me.moonstones}.` }); return; }
    if (!await confirmBox(`Buy ${it.name}?`, `◆${it.price} of your ◆${game.me.moonstones} Moonstones.`, `Buy for ◆${it.price}`)) return;
    try {
      await api.buy(it.id); sfx('coin');
      await game.refreshMe();
      toast({ title: `Bought ${it.name}`, text: isClothing(it) ? 'Try it on in your wardrobe.' : 'Place it from Decorate in your room.', icon: itemPreview(game, it, 32) });
      p.keepScroll = true; render();
    } catch (e) { sfx('error'); toast({ title: 'Could not buy', text: e.message }); }
  }
  render();
}
function groupBy(list, f) { const m = new Map(); for (const x of list) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return [...m]; }

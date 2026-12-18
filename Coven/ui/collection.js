// Deck collection: which of the 78 cards you've pulled, plus every unlock and your progress.
import { h, fill, pic, panel, timeAgo } from './dom.js';
import { api } from '../api.js';
import { openReading } from './readings.js';
import { SPREAD_BY_ID } from '../shared/tarot.js';
import { sfx } from '../engine/audio.js';
import { CARDS, SUITS, CARD_BY_ID } from '../shared/tarot.js';
import { ITEMS } from '../shared/catalog.js';
import { ruleProgress } from '../shared/economy.js';
import { cardSprite } from '../art/cards.js';
import { itemPreview } from './shop.js';

export function openCollection(game) {
  const seen = new Set(game.me.stats.cards);
  const stats = { ...game.me.stats, cards: seen };
  const group = (title, list) => h('div', {}, h('h3', { style: { margin: '10px 0 6px' } }, `${title} · ${list.filter(c => seen.has(c.id)).length}/${list.length}`),
    h('div', { class: 'coll' }, list.map(c => { const t = seen.has(c.id) ? c.name : `${c.name} (not pulled yet)`; return h('button', { class: 'coll-btn', title: t, 'aria-label': t, onclick: () => { sfx('card'); openCardHistory(game, c.id, { back: () => openCollection(game) }); } }, pic(cardSprite(c.id), 2, seen.has(c.id) ? '' : 'miss')); })));
  const milestones = ITEMS.filter(i => i.unlock).map(it => ({ it, pr: ruleProgress(it.unlock, stats) })).sort((a, b) => (a.pr.have >= a.pr.need) - (b.pr.have >= b.pr.need) || b.pr.have / b.pr.need - a.pr.have / a.pr.need);
  panel({ id: 'deck', title: 'Deck Collection', wide: true, body: [
    h('div', { class: 'row', style: { gap: '16px' } },
      h('div', { class: 'px', style: { fontSize: '28px' } }, `${seen.size}/78`), h('div', { class: 'muted' }, `cards pulled across ${game.me.stats.readings} reading${game.me.stats.readings === 1 ? '' : 's'} · ${game.me.stats.comments} comment${game.me.stats.comments === 1 ? '' : 's'} on friends' readings`)),
    h('div', { class: 'progress', style: { margin: '8px 0 4px' } }, h('i', { style: { width: `${seen.size / 78 * 100}%` } })),
    group('Major Arcana', CARDS.filter(c => c.arcana === 'major')),
    ...SUITS.map(s => group(s.name, CARDS.filter(c => c.suit === s.id))),
    h('h3', { style: { margin: '18px 0 6px' } }, 'Unlocks'),
    h('div', { class: 'stack' }, milestones.map(({ it, pr }) => h('div', { class: `unlock-row${pr.have >= pr.need ? ' done' : ''}` }, itemPreview(game, it, 40),
      h('div', {}, h('div', { class: 'px' }, it.name), h('div', { class: 'small muted' }, pr.label), h('div', { class: 'progress' }, h('i', { style: { width: `${pr.have / pr.need * 100}%` } }))),
      h('span', { class: 'px small' }, pr.have >= pr.need ? '✓' : `${pr.have}/${pr.need}`)))),
  ] });
  void CARD_BY_ID;
}

/** One card: its meanings, how often it has come up (yours or everyone's), and every reading it appeared in. */
export function openCardHistory(game, cardId, { back } = {}) {
  const c = CARD_BY_ID[cardId]; if (!c) return;
  let who = game.me.id;
  const p = panel({ id: 'card', title: c.name, wide: true, back });
  const list = h('div', { class: 'stack', style: { gap: '6px' } });
  const stats = h('p', { class: 'muted', style: { margin: 0 } }, '…');
  const tabs = h('div', { class: 'tabs' });
  const self = () => openCardHistory(game, cardId, { back });
  function renderTabs() { fill(tabs, [[game.me.id, 'My readings'], [null, 'Everyone']].map(([v, n]) => h('button', { class: `chip${who === v ? ' on' : ''}`, onclick: () => { who = v; renderTabs(); load(); } }, n))); }
  async function load() {
    fill(list, h('p', { class: 'muted small' }, 'Looking through the readings…'));
    try {
      const r = await api.cardHistory(cardId, who);
      stats.textContent = r.count ? `Came up ${r.count} time${r.count === 1 ? '' : 's'}${r.reversed ? `, ${r.reversed} reversed` : ''}${r.daily ? ` · ${r.daily}× as card of the day` : ''}.` : `Not in ${who ? 'your' : 'any'} readings yet${r.daily ? ` (but ${r.daily}× as card of the day)` : ''}.`;
      fill(list, r.readings.map(x => h('button', { class: 'hist-item', onclick: () => openReading(game, x.id, { back: self }) },
        h('div', {}, h('b', {}, x.title), h('div', { class: 'meta' }, `${who ? '' : `${game.playerById(x.playerId)?.name ?? 'Someone'} · `}${x.position}${x.reversed ? ' · reversed' : ''} · ${SPREAD_BY_ID[x.spread]?.name ?? ''}`), x.note ? h('div', { class: 'small muted', style: { fontStyle: 'italic' } }, `“${x.note}”`) : null),
        h('span', { class: 'meta' }, timeAgo(x.createdAt)))));
    } catch (e) { fill(list, h('p', { class: 'err' }, e.message)); }
  }
  const kind = c.arcana === 'major' ? `Major Arcana · ${c.number}` : `${c.suit[0].toUpperCase()}${c.suit.slice(1)}`;
  p.setBody(h('div', { class: 'card-hist-head' }, pic(cardSprite(cardId), 2, 'card-img'),
    h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'small muted' }, kind),
      h('div', {}, h('b', {}, 'Upright: '), c.up), h('div', {}, h('b', {}, 'Reversed: '), c.rev), stats)),
    h('div', { style: { marginTop: '12px' } }, tabs), list);
  renderTabs(); load();
}

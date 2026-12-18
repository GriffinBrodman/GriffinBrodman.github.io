import { h, fill, pic, panel, closePanel, timeAgo } from './dom.js';
import { characterSprite } from '../art/character.js';
import { api } from '../api.js';
import { isOnline, whereIs } from '../world/npc.js';
import { locationName } from '../world/locations.js';
import { cardSprite } from '../art/cards.js';
import { PETS } from '../shared/pets.js';
import { openReading, openFeed } from './readings.js';
import { openJournal } from './journal.js';

export async function openProfile(game, pl) {
  if (!pl) return;
  const online = isOnline(pl, game.now());
  const latest = h('div', { class: 'stack' }, h('p', { class: 'muted small' }, 'Looking for their latest reading…'));
  panel({ id: 'profile', title: pl.name, center: true, body: [
    h('div', { class: 'profile' }, pic(characterSprite(pl.avatar, 'down', 0), 4),
      h('div', { class: 'stack', style: { gap: '4px' } },
        h('div', { class: 'row' }, h('span', { class: `dot${online ? ' on' : ''}` }), h('span', { class: 'small' }, online ? 'here right now' : `last seen ${pl.lastSeen ? timeAgo(pl.lastSeen) : 'a while ago'}`)),
        pl.status ? h('div', { class: 'status-line' }, `“${pl.status}”`) : null,
        h('div', { class: 'small muted' }, `${pl.readings} reading${pl.readings === 1 ? '' : 's'}${pl.pet && PETS[pl.pet] ? ` · lives with a ${PETS[pl.pet].name.toLowerCase()}` : ''}`),
        h('div', { class: 'small muted' }, `wandering around ${locationName(whereIs(pl, game.now()), game.players)}`))),
    h('h3', { style: { margin: '14px 0 6px' } }, 'Latest reading'), latest,
  ], foot: [
    h('button', { class: 'btn ghost', onclick: () => openFeed(game, { player: pl.id }) }, 'All readings'),
    h('button', { class: 'btn ghost', onclick: () => openJournal(game, pl.id, { back: () => openProfile(game, pl) }) }, '📊 Journal'),
    h('button', { class: 'btn primary', onclick: () => { closePanel(); game.goTo(`room:${pl.id}`); } }, `Visit ${pl.name}'s room`),
  ] });
  try {
    const [r] = await api.readings({ player: pl.id, limit: 1 });
    fill(latest, r ? h('button', { class: 'reading-item', onclick: () => openReading(game, r.id) }, h('div', { class: 'mini' }, r.cards.slice(0, 3).map(c => pic(cardSprite(c.card), 1, `card-img${c.reversed ? ' rev' : ''}`))),
      h('div', {}, h('h3', {}, r.title), h('div', { class: 'meta' }, `${timeAgo(r.createdAt)} · ${r.commentCount} comments`))) : h('p', { class: 'muted small' }, 'No readings yet.'));
  } catch { fill(latest, ); }
}

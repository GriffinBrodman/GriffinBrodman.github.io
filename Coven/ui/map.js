import { h, pic, panel, closePanel } from './dom.js';
import { LOCATIONS, COMMON } from '../world/locations.js';
import { whereIs } from '../world/npc.js';
import { characterSprite } from '../art/character.js';

export function openMap(game) {
  const now = game.now();
  const at = id => game.players.filter(p => p.id !== game.me.id && whereIs(p, now) === id);
  const who = id => at(id).map(p => pic(characterSprite(p.avatar, 'down', 0), 1));
  const busiest = [...COMMON].sort((a, b) => at(b).length - at(a).length)[0];
  const crowd = at(busiest).length >= 2 ? busiest : null;
  const go = id => { closePanel(); game.goTo(id); };
  const row = (id, name, desc) => h('button', { class: `btn${game.locId === id ? ' gold' : ''}`, onclick: () => go(id), disabled: game.locId === id, 'aria-label': `${name}${game.locId === id ? ' (you are here)' : ''}. ${desc}.${id === crowd ? ' Most of the coven is gathering here.' : ''}${at(id).length ? ` Here: ${at(id).map(p => p.name).join(', ')}.` : ''}` },
    h('div', { style: { flex: 1, textAlign: 'left' } }, h('div', {}, name, id === crowd ? h('span', { class: 'small', style: { color: '#f2d36b', marginLeft: '6px' } }, '✦ gathering') : null), h('div', { class: 'small muted', style: { fontFamily: 'var(--body)', fontWeight: 400 } }, desc)), h('div', { class: 'row', style: { gap: '2px' } }, who(id)));
  panel({ id: 'map', title: 'Where to?', center: true, body: h('div', { class: 'map' },
    row('courtyard', LOCATIONS.courtyard.name, 'the garden, fountain and Reading Board'),
    row('library', LOCATIONS.library.name, 'books, armchairs, quiet'),
    row('tearoom', LOCATIONS.tearoom.name, 'the fire, tea, and the shop counter'),
    row('observatory', LOCATIONS.observatory.name, 'stars and your deck collection'),
    row('hall', LOCATIONS.hall.name, 'everyone’s doors'),
    h('hr', { style: { border: 0, borderTop: '2px solid #5a4a6e', width: '100%' } }),
    ...game.players.map(p => row(`room:${p.id}`, p.id === game.me.id ? 'My room' : `${p.name}'s room`, p.id === game.me.id ? 'home sweet home' : 'come say hi'))) });
}

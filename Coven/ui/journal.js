// Journal stats: a player's readings at a glance. Which cards keep finding them, suits, moods,
// streaks and how often they read. Anyone can look at anyone's (the coven is small and shares).
import { h, fill, pic, panel } from './dom.js';
import { api } from '../api.js';
import { cardSprite } from '../art/cards.js';
import { CARD_BY_ID, SPREAD_BY_ID, MOODS } from '../shared/tarot.js';
import { openCardHistory } from './collection.js';
import { openFeed } from './readings.js';
import { sfx } from '../engine/audio.js';

const SUIT_ROWS = [['major', 'Major Arcana', '#a77bd8'], ['wands', 'Wands', '#e08a3c'], ['cups', 'Cups', '#5aa0d8'], ['swords', 'Swords', '#b8c0d0'], ['pentacles', 'Pentacles', '#c9b04a']];
// A full 78-card deck is 22 majors and 14 of each suit: "expected" share if draws were random.
const EXPECT = { major: 22 / 78, wands: 14 / 78, cups: 14 / 78, swords: 14 / 78, pentacles: 14 / 78 };
const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export async function openJournal(game, pid, { back } = {}) {
  const pl = game.playerById(pid);
  const mine = pid === game.me.id;
  const self = () => openJournal(game, pid, { back });
  const p = panel({ id: 'journal', title: mine ? 'My journal' : `${pl?.name ?? 'Their'}'s journal`, wide: true, back, body: h('p', { class: 'muted' }, 'Counting the cards…') });
  let j;
  try { j = await api.journal(pid); } catch (e) { p.setBody(h('p', { class: 'err' }, e.message)); return; }
  if (!j.readings && !j.daily.total) {
    p.setBody(h('div', { class: 'empty' }, h('p', {}, mine ? 'Your journal is empty so far. Post a reading or draw a card of the day, and this page fills in.' : `${pl?.name ?? 'They'} hasn't posted any readings yet.`)));
    return;
  }
  const big = (n, label) => h('div', { class: 'jstat' }, h('div', { class: 'px n' }, String(n)), h('div', { class: 'small muted' }, label));
  const section = (title, ...kids) => h('section', { class: 'jsec' }, h('h3', {}, title), ...kids);

  const suitTotal = Object.values(j.suits).reduce((a, b) => a + b, 0);
  const suitBars = h('div', { class: 'bars' }, SUIT_ROWS.map(([id, name, col]) => {
    const share = pct(j.suits[id], suitTotal), exp = Math.round(EXPECT[id] * 100);
    const lean = suitTotal >= 12 ? (share >= exp + 8 ? ' · more than chance' : share <= exp - 8 ? ' · fewer than chance' : '') : '';
    return h('div', { class: 'bar-row', role: 'img', 'aria-label': `${name}: ${j.suits[id]} cards, ${share}%${lean}` },
      h('span', { class: 'bl' }, name),
      h('span', { class: 'bt' }, h('i', { style: { width: `${share}%`, background: col } }), h('b', { class: 'exp', style: { left: `${exp}%` }, title: `${exp}% if the deck were random` })),
      h('span', { class: 'bv' }, `${share}%`, h('small', { class: 'muted' }, lean)));
  }));

  const maxM = Math.max(1, ...j.perMonth.map(m => m.n));
  const months = h('div', { class: 'months', role: 'img', 'aria-label': `Readings per month: ${j.perMonth.map(m => `${monthName(m.month)} ${m.n}`).join(', ')}` },
    j.perMonth.map(m => h('div', { class: 'mcol' }, h('span', { class: 'small' }, m.n ? String(m.n) : ''), h('i', { style: { height: `${Math.round(m.n / maxM * 64)}px` } }), h('span', { class: 'small muted' }, monthName(m.month)))));

  const moodList = Object.entries(j.moods).sort((a, b) => b[1] - a[1]);
  const spreadList = Object.entries(j.spreads).sort((a, b) => b[1] - a[1]);
  const deckList = Object.entries(j.decks).sort((a, b) => b[1] - a[1]);
  const goFeed = f => () => openFeed(game, { player: pid, ...f });

  p.setBody(
    h('div', { class: 'jstats' },
      big(j.readings, plural(j.readings, 'reading').replace(/^\d+ /, '')),
      big(`${j.unique}/78`, 'different cards'),
      big(`${pct(j.reversed, j.drawn)}%`, 'reversed'),
      big(j.followups, j.followups === 1 ? 'follow-up' : 'follow-ups'),
      big(j.daily.current, `day card streak (best ${j.daily.best})`),
      big(j.words.toLocaleString(), 'words written')),
    j.first ? h('p', { class: 'small muted', style: { margin: '6px 0 0' } }, `Reading since ${new Date(j.first).toLocaleDateString(undefined, { dateStyle: 'long' })}.`) : null,
    j.top.length ? section('Cards that keep finding ' + (mine ? 'you' : 'them'),
      h('div', { class: 'top-cards' }, j.top.map(t => h('button', { class: 'top-card', 'aria-label': `${CARD_BY_ID[t.card].name}, ${plural(t.n, 'time')}`, title: CARD_BY_ID[t.card].name, onclick: () => { sfx('card'); openCardHistory(game, t.card, { back: self }); } },
        pic(cardSprite(t.card), 2, 'card-img'), h('span', { class: 'nm' }, CARD_BY_ID[t.card].name), h('span', { class: 'px' }, `×${t.n}`))))) : null,
    suitTotal ? section('Suits', suitBars, h('p', { class: 'small muted', style: { margin: '4px 0 0' } }, 'The little mark shows the share you would expect from a shuffled deck.')) : null,
    section('Readings per month', months),
    moodList.length ? section('Moods', h('div', { class: 'chips' }, moodList.map(([m, n]) => h('button', { class: 'chip', onclick: goFeed({ mood: MOODS.includes(m) ? m : '' }) }, `${m} ×${n}`)))) : null,
    h('div', { class: 'jcols' },
      spreadList.length ? section('Spreads', h('div', { class: 'chips' }, spreadList.map(([s, n]) => h('button', { class: 'chip', onclick: goFeed({ spread: s }) }, `${SPREAD_BY_ID[s]?.name ?? s} ×${n}`)))) : null,
      deckList.length ? section('Decks', h('div', { class: 'chips' }, deckList.map(([d, n]) => h('button', { class: 'chip', onclick: goFeed({ deck: d }) }, `${d} ×${n}`)))) : null),
  );
  p.setFoot(h('button', { class: 'btn primary', onclick: goFeed({}) }, mine ? 'All my readings' : `All ${pl?.name ?? 'their'}'s readings`));
}

function monthName(mk) {
  const [y, m] = mk.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short' });
}

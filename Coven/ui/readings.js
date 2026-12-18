// Readings: new-reading ritual, reading view (with comments), and the feed.
import { h, fill, keepFocus, pic, panel, closePanel, toast, timeAgo, confirmBox } from './dom.js';
import { api } from '../api.js';
import { cardSprite, cardBack, CARD_W, CARD_H } from '../art/cards.js';
import { characterSprite } from '../art/character.js';
import { CARDS, CARD_BY_ID, SPREADS, SPREAD_BY_ID, MOODS, customPositions, SUITS } from '../shared/tarot.js';
import { REWARDS } from '../shared/economy.js';
import { sfx } from '../engine/audio.js';
import { openCardHistory } from './collection.js';
import { openJournal } from './journal.js';
import { openWeekly } from './weekly.js';

const DRAFT_KEY = 'coven.draft';
const DECKS_KEY = 'coven.decks';
/** Decks this person has used, most recent first (kept on this device). */
export function myDecks() { try { const d = JSON.parse(localStorage.getItem(DECKS_KEY)); return Array.isArray(d) ? d.filter(x => typeof x === 'string').slice(0, 8) : []; } catch { return []; } }
function rememberDeck(name) { name = (name || '').trim(); if (!name) return; try { localStorage.setItem(DECKS_KEY, JSON.stringify([name, ...myDecks().filter(d => d.toLowerCase() !== name.toLowerCase())].slice(0, 8))); } catch {} }
const deckList = id => h('datalist', { id }, myDecks().map(d => h('option', { value: d })));
const avatarPic = (av, s = 1) => pic(characterSprite(av, 'down', 0), s);
const cardPic = (id, s = 1, rev = false) => pic(id ? cardSprite(id) : cardBack(), s, `card-img${rev ? ' rev' : ''}`);

function positionsOf(r) { return r.spread === 'custom' ? customPositions(r.cards.length) : SPREAD_BY_ID[r.spread].positions; }

/** Lay out a spread of cards. cards: [{card, reversed, label}] */
export function spreadView(spreadId, cards, { maxW = 500, onSlot } = {}) {
  const pos = spreadId === 'custom' ? customPositions(cards.length) : SPREAD_BY_ID[spreadId].positions;
  const gapX = 10, gapY = 22;
  const maxX = Math.max(...pos.map(p => p.x)) + 1, maxY = Math.max(...pos.map(p => p.y)) + 1;
  const scale = Math.max(1, Math.min(2, Math.floor(maxW / (maxX * (CARD_W + gapX)))));
  const cw = CARD_W * scale + gapX, ch = CARD_H * scale + gapY;
  const box = h('div', { class: 'spread', style: { width: `${maxX * cw}px`, height: `${maxY * ch}px` } });
  pos.forEach((p, i) => {
    const c = cards[i] || {};
    const slot = h(onSlot ? 'button' : 'div', {
      class: `slot${p.rot ? ' rot' : ''}`, style: { left: `${p.x * cw}px`, top: `${p.y * ch + (p.rot ? Math.round(CARD_H * scale * 0.18) : 0)}px`, width: `${CARD_W * scale}px`, background: 'none', border: 0, padding: 0, cursor: onSlot ? 'pointer' : 'default', color: 'inherit', zIndex: p.rot ? 2 : 1 },
      onclick: onSlot ? () => onSlot(i) : null, title: c.card ? `${CARD_BY_ID[c.card].name}${c.reversed ? ' (reversed)' : ''}` : p.label,
    }, cardPic(c.card, scale, c.reversed), p.rot || pos.length === 1 ? null : h('span', { class: 'lbl' }, c.label || p.label));
    box.append(slot);
  });
  return box;
}

// ======================================================================= feed
const PERIODS = [['', 'Any time'], ['7', 'Past week'], ['31', 'Past month'], ['92', 'Past 3 months'], ['366', 'Past year']];
export function openFeed(game, { player = null, card = '', q = '', spread = '', mood = '', days = '', deck = '' } = {}) {
  let filter = player, loading = false, done = false, items = [];
  const search = h('input', { id: 'feed-q', type: 'search', placeholder: 'Search titles, questions, notes…', value: q, 'aria-label': 'Search readings' });
  const cardSel = h('select', { id: 'feed-card', 'aria-label': 'Only readings with this card' }, h('option', { value: '' }, 'Any card'), CARDS.map(c => h('option', { value: c.id, selected: c.id === card }, c.name)));
  let searchT = 0;
  search.addEventListener('input', () => { clearTimeout(searchT); searchT = setTimeout(() => setFilter(filter), 350); });
  const spreadSel = h('select', { id: 'feed-spread', 'aria-label': 'Only this spread' }, h('option', { value: '' }, 'Any spread'), SPREADS.map(s => h('option', { value: s.id, selected: s.id === spread }, s.name)));
  const moodSel = h('select', { id: 'feed-mood', 'aria-label': 'Only this mood' }, h('option', { value: '' }, 'Any mood'), MOODS.map(m => h('option', { value: m, selected: m === mood }, m)));
  const daysSel = h('select', { id: 'feed-days', 'aria-label': 'Only readings from' }, PERIODS.map(([v, n]) => h('option', { value: v, selected: v === String(days) }, n)));
  for (const s of [cardSel, spreadSel, moodSel, daysSel]) s.addEventListener('change', () => setFilter(filter));
  let deckF = deck;
  const deckChip = h('button', { class: 'chip on', onclick: () => { deckF = ''; setFilter(filter); search.focus(); } });
  const filtered = () => !!(search.value.trim() || cardSel.value || spreadSel.value || moodSel.value || daysSel.value || deckF);
  const state = () => ({ player: filter, card: cardSel.value, q: search.value, spread: spreadSel.value, mood: moodSel.value, days: daysSel.value, deck: deckF });
  const clearBtn = h('button', { class: 'btn small ghost', onclick: () => { search.value = ''; deckF = ''; for (const s of [cardSel, spreadSel, moodSel, daysSel]) s.value = ''; setFilter(filter); search.focus(); } }, 'Clear filters');
  const filtersBtn = h('button', { class: 'btn small feed-filters-toggle', 'aria-expanded': 'false', onclick: () => { const c = bar.classList.toggle('collapsed'); filtersBtn.setAttribute('aria-expanded', String(!c)); filtersBtn.textContent = c ? 'Filters ▾' : 'Filters ▴'; } }, 'Filters ▾');
  const bar = h('div', { class: `journal-bar${deck || card || spread || mood || days ? '' : ' collapsed'}` }, search, filtersBtn, cardSel, spreadSel, moodSel, daysSel, deckChip, clearBtn);
  const resultsLive = h('div', { class: 'sr-only', 'aria-live': 'polite' });
  const nudgeBox = h('div', { class: 'nudges' });
  // this week's shared spread, as a banner at the top of the Board
  const wk = game.me.weekly;
  const weeklyBanner = wk ? h('button', { class: `weekly-banner${wk.drawn ? '' : ' todo'}`, onclick: () => openWeekly(game, { back: () => openFeed(game, state()) }) },
    h('span', { class: 'px' }, '✦ The Coven Spread'), h('span', { class: 'small' }, wk.drawn ? `${wk.count} drawn this week · see the spread` : `${wk.count} drawn this week · draw your card (+◆${REWARDS.weekly})`)) : null;
  const statsBtn = h('button', { class: 'btn small', onclick: () => openJournal(game, filter ?? game.me.id, { back: () => openFeed(game, state()) }) });
  const list = h('div', { class: 'feed' });
  const more = h('button', { class: 'btn ghost', onclick: () => load() }, 'Older readings');
  const tabs = h('div', { class: 'tabs' });
  const p = panel({ id: 'feed', title: player ? `${game.playerById(player)?.name ?? 'Their'}'s readings` : 'Reading Board', body: [weeklyBanner, tabs, bar, resultsLive, nudgeBox, list, h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '12px' } }, more)] });
  function renderTabs() {
    keepFocus(tabs, () => fill(tabs, 
      h('button', { class: `chip${filter == null ? ' on' : ''}`, onclick: () => setFilter(null) }, 'Everyone'),
      ...game.players.map(pl => h('button', { class: `chip${filter === pl.id ? ' on' : ''}`, onclick: () => setFilter(pl.id) }, pic(characterSprite(pl.avatar, 'down', 0), 1), pl.id === game.me.id ? 'Mine' : pl.name)),
      statsBtn));
    statsBtn.textContent = filter == null || filter === game.me.id ? '📊 My stats' : `📊 ${game.playerById(filter)?.name ?? 'Their'}'s stats`;
    clearBtn.hidden = !filtered();
    deckChip.hidden = !deckF; deckChip.textContent = `Deck: ${deckF} ✕`; deckChip.setAttribute('aria-label', `Deck filter ${deckF}. Remove`);
  }
  async function loadNudges() {
    const my = gen;
    nudgeBox.replaceChildren();
    if ((filter != null && filter !== game.me.id) || filtered()) return;
    let list;
    try { list = await api.nudges(); } catch { return; }
    if (!list.length || my !== gen) return;
    fill(nudgeBox, h('div', { class: 'px small', style: { marginBottom: '4px' } }, `✎ How did these turn out? A follow-up earns ◆${REWARDS.followup}.`), list.slice(0, 2).map(r => h('div', { class: 'nudge' },
      h('div', { class: 'mini' }, r.cards.slice(0, 3).map(c => cardPic(c.card, 1, c.reversed))),
      h('div', { style: { flex: '1 1 140px', minWidth: 0 } }, h('b', {}, r.title), h('div', { class: 'small muted' }, timeAgo(r.createdAt))),
      h('div', { class: 'row' }, h('button', { class: 'btn small primary', 'aria-label': `Add follow-up: ${r.title}`, onclick: () => openReading(game, r.id, { back: () => openFeed(game, state()), followup: true }) }, 'Add follow-up'),
        h('button', { class: 'btn small ghost', 'aria-label': `Not now: ${r.title}`, onclick: async () => { try { await api.skipNudge(r.id); } catch {} game.refreshMe(); await loadNudges(); (nudgeBox.querySelector('.btn.primary') || search).focus(); } }, 'Not now')))));
  }
  let gen = 0;
  function setFilter(f) { filter = f; items = []; done = false; loading = false; gen++; list.replaceChildren(); renderTabs(); loadNudges(); p.setTitle(f ? `${f === game.me.id ? 'My' : `${game.playerById(f)?.name}'s`} readings` : 'Reading Board'); load(); }
  async function load() {
    if (loading || done) return;
    loading = true; more.disabled = true;
    const my = gen;
    try {
      const batch = await api.readings({ player: filter ?? undefined, before: items.at(-1)?.id, limit: 15, card: cardSel.value, q: search.value.trim(), spread: spreadSel.value, mood: moodSel.value, days: daysSel.value, deck: deckF });
      if (my !== gen) return; // the filter changed while this was loading
      items.push(...batch);
      if (batch.length < 15) done = true;
      for (const r of batch) list.append(feedItem(game, r, () => openFeed(game, state())));
      if (filtered() && !batch.length && items.length === 0) resultsLive.textContent = 'No readings match those filters.';
      else if (filtered() && my === gen) resultsLive.textContent = `${items.length}${done ? '' : '+'} reading${items.length === 1 ? '' : 's'} found.`;
      if (!items.length) list.append(filtered() ? h('p', { class: 'muted', style: { textAlign: 'center' } }, 'No readings match that search.') : emptyFeed(game, filter));
    } catch (e) { if (my === gen) list.append(h('p', { class: 'err' }, e.message)); }
    if (my !== gen) return;
    loading = false; more.disabled = false; more.hidden = done;
  }
  renderTabs(); load(); loadNudges();
}

function emptyFeed(game, filter) {
  const mine = filter === game.me.id || filter == null;
  return h('div', { class: 'empty' }, pic(cardBack(), 2), h('p', {}, mine ? 'No readings here yet.' : 'Nothing posted yet.'),
    mine ? h('button', { class: 'btn primary', onclick: () => openNewReading(game) }, '✦ Post a reading') : null);
}

function feedItem(game, r, back) {
  const who = game.playerById(r.playerId);
  const isNew = r.playerId !== game.me.id && r.id > (game.prevRead ?? Infinity) && !game.seenReadings?.has(r.id);
  return h('button', { class: 'reading-item', onclick: () => { sfx('card'); openReading(game, r.id, { back }); } },
    h('div', { class: 'mini' }, r.cards.slice(0, 3).map(c => cardPic(c.card, 1, c.reversed))),
    h('div', {},
      h('h3', {}, isNew ? [h('span', { class: 'new-dot', 'aria-hidden': 'true' }, '●'), h('span', { class: 'sr-only' }, 'New: ')] : null, r.title),
      h('div', { class: 'meta' }, h('span', { class: 'avatar-chip' }, who?.name ?? 'Someone'), ` · ${SPREAD_BY_ID[r.spread]?.name ?? 'Spread'} · ${timeAgo(r.createdAt)}`),
      r.question ? h('div', { class: 'small muted', style: { marginTop: '4px', fontStyle: 'italic' } }, `“${r.question}”`) : null,
      h('div', { class: 'meta', style: { marginTop: '4px' } }, `${r.commentCount} comment${r.commentCount === 1 ? '' : 's'}${r.mood ? ` · feeling ${r.mood}` : ''}${r.photo ? ' · 📷' : ''}`)));
}

// ======================================================================= view
export async function openReading(game, id, { back, followup = false } = {}) {
  (game.seenReadings ??= new Set()).add(id);
  const p = panel({ id: 'reading', title: 'Reading', wide: true, back, body: h('p', { class: 'muted' }, 'Turning the cards…') });
  let r;
  try { r = await api.reading(id); } catch (e) { p.setBody(h('p', { class: 'err' }, e.message)); return; }
  const who = game.playerById(r.playerId);
  const mine = r.playerId === game.me.id;
  p.setTitle(r.title);
  const commentsEl = h('div', {});
  const renderComments = () => fill(commentsEl,
    h('h3', { style: { margin: '18px 0 4px' } }, `Comments & follow-ups (${r.comments.length})`),
    r.comments.length ? null : h('p', { class: 'muted small' }, mine ? 'No one has commented yet. You can add follow-ups as things play out.' : `Be the first to share a thought. Thoughtful comments (${REWARDS.commentMinChars}+ characters) earn you ◆${REWARDS.comment}.`),
    r.comments.map(c => {
      const a = game.playerById(c.playerId), follow = c.playerId === r.playerId;
      return h('div', { class: `comment${follow ? ' followup' : ''}` }, a ? avatarPic(a.avatar, 1) : h('span'),
        h('div', {}, h('div', { class: 'meta' }, follow ? h('span', { class: 'tag' }, 'FOLLOW-UP · ') : null, h('b', {}, a?.name ?? 'Someone'), ` · ${follow ? new Date(c.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) : timeAgo(c.createdAt)}`), h('div', { class: 'body' }, c.body)));
    }));
  renderComments();
  const box = h('textarea', { id: `comment-${r.id}`, placeholder: mine ? 'Add a follow-up: how did it turn out?' : `Say something kind or curious to ${who?.name ?? 'them'}…`, rows: 3, maxLength: 1000 });
  const hint = h('div', { class: 'small muted' });
  const updHint = () => {
    const n = Array.from(box.value.trim()).length;
    const fresh = !r.comments.some(c => c.playerId === game.me.id && c.rewarded) && Date.now() - r.createdAt >= REWARDS.followupMinAgeMs;
    hint.textContent = mine ? (fresh ? (n >= REWARDS.followupMinChars ? `✦ a follow-up earns ◆${REWARDS.followup}` : `Follow-ups (${REWARDS.followupMinChars}+ characters) earn ◆${REWARDS.followup}, once per reading`) : '') : n >= REWARDS.commentMinChars ? `✦ earns ◆${REWARDS.comment} (once per reading, ${REWARDS.commentDailyCap}/day)` : n ? `${REWARDS.commentMinChars - n} more characters to earn Moonstones` : '';
  };
  box.addEventListener('input', updHint);
  const send = h('button', { class: 'btn primary', onclick: async () => {
    if (!box.value.trim()) return;
    send.disabled = true;
    try {
      const res = await api.comment(r.id, box.value);
      r.comments.push({ id: res.id, playerId: game.me.id, body: box.value.trim(), createdAt: Date.now(), rewarded: !!res.reward });
      box.value = ''; updHint(); renderComments(); sfx('pop'); send.disabled = false; box.focus();
      if (res.reward) game.bumpStones(res.reward, res.followup ? 'for your follow-up' : 'for your comment');
      else if (res.why === 'already' && !mine) toast({ title: 'Comment posted', text: 'You already earned Moonstones on this reading.' });
      else if (res.why === 'cap') toast({ title: 'Comment posted', text: `You've hit today's ${REWARDS.commentDailyCap} rewarded comments. Thank you for being lovely.` });
      if (res.unlocked?.length) game.showUnlocks(res.unlocked);
      game.refreshMe();
    } catch (e) { toast({ title: 'Could not post', text: e.message }); sfx('error'); }
    send.disabled = false;
  } }, mine ? 'Add follow-up' : 'Comment');

  const reopen = () => openReading(game, r.id, { back });
  function editMode() {
    const title = h('input', { id: 'ed-title', maxLength: 80, value: r.title });
    const question = h('textarea', { id: 'ed-q', rows: 2, maxLength: 300 }, r.question || '');
    const notes = r.cards.map((c, i) => h('textarea', { id: `ed-note-${i}`, rows: 2, maxLength: 1000, placeholder: 'What does this card say to you here?' }, c.note || ''));
    const interp = h('textarea', { id: 'ed-interp', rows: 5, maxLength: 6000 }, r.interpretation || '');
    const deck = h('input', { id: 'ed-deck', maxLength: 40, value: r.deck || '', list: 'ed-decks', placeholder: 'e.g. Rider–Waite' });
    let mood = r.mood;
    const moods = h('div', { class: 'chips' });
    const drawMoods = () => fill(moods, MOODS.map(m => h('button', { class: `chip${mood === m ? ' on' : ''}`, onclick: () => { mood = mood === m ? null : m; drawMoods(); } }, m)));
    drawMoods();
    const err = h('div', { class: 'err', role: 'alert' });
    const snap = () => JSON.stringify([title.value, question.value, interp.value, mood, deck.value, notes.map(n => n.value)]);
    const start = snap();
    p.setGuard(() => snap() === start || confirmBox('Discard your edits?', 'Your changes to this reading haven’t been saved.', 'Discard'));
    p.setTitle(`Editing: ${r.title}`);
    p.setBody(h('p', { class: 'muted small', style: { marginTop: 0 } }, 'You can change the words. The cards you drew stay as they fell.'),
      h('div', { class: 'stack' }, h('label', { class: 'field' }, 'Title', title), h('label', { class: 'field' }, 'Your question', question),
        r.cards.map((c, i) => h('div', { class: 'card-row' }, cardPic(c.card, 1, c.reversed), h('label', { class: 'field' }, `${c.label || positionsOf(r)[i]?.label}: ${CARD_BY_ID[c.card].name}${c.reversed ? ' (reversed)' : ''}`, notes[i]))),
        h('label', { class: 'field' }, 'Overall reflection', interp), h('div', {}, h('div', { class: 'px', style: { marginBottom: '6px' } }, 'Mood'), moods),
        h('label', { class: 'field' }, 'Deck used (optional)', deck, deckList('ed-decks'))));
    p.setFoot(err, h('button', { class: 'btn ghost', onclick: async () => { if (snap() === start || await confirmBox('Discard your edits?', 'Your changes to this reading haven’t been saved.', 'Discard')) reopen(); } }, 'Cancel'), h('button', { class: 'btn primary', onclick: async e => {
      const b = e.currentTarget; b.disabled = true;
      if (snap() === start) { reopen(); return; }
      try { p.setGuard(null); await api.editReading(r.id, { title: title.value, question: question.value, interpretation: interp.value, mood, deck: deck.value, notes: notes.map(n => n.value) }); rememberDeck(deck.value); sfx('pop'); toast({ title: 'Reading updated' }); reopen(); }
      catch (x) { err.textContent = x.message; b.disabled = false; sfx('error'); }
    } }, 'Save changes'));
    title.focus();
  }
  const cards = r.cards.map((c, i) => ({ ...c, label: c.label || positionsOf(r)[i]?.label }));
  p.setFoot();
  p.setBody(
    h('div', { class: 'row', style: { justifyContent: 'space-between' } },
      h('div', { class: 'avatar-chip' }, who ? avatarPic(who.avatar, 2) : null, h('div', {}, h('b', {}, who?.name ?? 'Someone'), h('div', { class: 'meta' }, `${SPREAD_BY_ID[r.spread]?.name} · ${new Date(r.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}${r.mood ? ` · feeling ${r.mood}` : ''}${r.deck ? ` · ${r.deck}${/\bdeck$/i.test(r.deck) ? '' : ' deck'}` : ''}${r.editedAt ? ' · edited' : ''}`))),
      mine ? h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: editMode }, '✎ Edit'), h('button', { class: 'btn small ghost', onclick: async () => {
        if (!await confirmBox('Delete this reading?', 'It will be gone for everyone, with its comments. Moonstones and unlocks you earned stay yours.', 'Delete')) return;
        try { await api.deleteReading(r.id); closePanel(); toast({ title: 'Reading deleted' }); game.refreshMe(); } catch (e) { toast({ title: 'Could not delete', text: e.message }); }
      } }, 'Delete')) : null),
    r.question ? h('p', { style: { fontStyle: 'italic', fontSize: '18px', margin: '12px 0 4px' } }, `“${r.question}”`) : null,
    h('div', { style: { overflowX: 'auto' } }, spreadView(r.spread, cards, { maxW: Math.min(800, innerWidth - 60) })),
    r.photo ? h('img', { class: 'photo', src: r.photo, alt: `Photo of ${who?.name ?? 'their'} spread`, loading: 'lazy' }) : null,
    h('div', { class: 'card-list', style: { marginTop: '12px' } }, cards.map(c => {
      const card = CARD_BY_ID[c.card];
      return h('div', { class: 'card-row' }, h('button', { class: 'card-link', title: `Every reading with ${card.name}`, 'aria-label': `${card.name}: every reading with it`, onclick: () => openCardHistory(game, c.card, { back: reopen }) }, cardPic(c.card, 1, c.reversed)),
        h('div', {}, h('div', { class: 'meta' }, c.label), h('h4', {}, card.name, c.reversed ? ' (reversed)' : ''),
          h('div', { class: 'kw' }, c.reversed ? card.rev : card.up), c.note ? h('p', { class: 'prose', style: { margin: '6px 0 0' } }, c.note) : null));
    })),
    r.interpretation ? h('div', {}, h('h3', { style: { margin: '18px 0 6px' } }, 'Reflection'), h('p', { class: 'prose', style: { margin: 0 } }, r.interpretation)) : null,
    commentsEl,
    h('div', { class: 'stack', style: { marginTop: '8px' } }, box, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, hint, send)),
  );
  updHint();
  if (followup) requestAnimationFrame(() => { box.scrollIntoView({ block: 'center' }); box.focus(); });
}

// ======================================================================= new reading
export function openNewReading(game) {
  const fresh = () => ({ step: 0, title: '', question: '', spread: 'ppf', customN: 3, cards: [], cur: 0, last: -1, interpretation: '', mood: null, deck: myDecks()[0] || '', photo: null, filter: 'all', q: '' });
  let st = loadDraft() || fresh();
  let resumed = !!(st.title || st.question || st.cards.some(c => c.card) || st.interpretation);
  let saveT = 0;
  const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => saveDraft(st), 350); };
  const err = h('div', { class: 'err', role: 'alert' });
  const p = panel({ id: 'new', title: 'New reading', wide: true, onClose: () => saveDraft(st) });
  const positions = () => st.spread === 'custom' ? customPositions(st.customN) : SPREAD_BY_ID[st.spread].positions;
  const fitCards = () => { const n = positions().length; st.cards = Array.from({ length: n }, (_, i) => st.cards[i] || { card: null, reversed: false, note: '', label: st.spread === 'custom' ? (st.cards[i]?.label || '') : '' }); st.cur = Math.min(st.cur, n - 1); };
  fitCards();
  const steps = ['Spread', 'Cards', 'Reflect'];
  const stepper = () => [h('div', { class: 'tabs', role: 'group', 'aria-label': 'Steps' }, steps.map((s, i) => h('button', { class: `chip${st.step === i ? ' on' : ''}`, 'aria-current': st.step === i ? 'step' : null, onclick: () => go(i), disabled: i > maxStep() }, `${i + 1}. ${s}`))),
    resumed ? h('div', { class: 'resume' }, h('span', {}, '✎ Picking up your unfinished reading.'), h('button', { class: 'btn small ghost', onclick: () => { clearDraft(); st = fresh(); resumed = false; render(); } }, 'Start over')) : null];
  const maxStep = () => (st.title.trim() ? (st.cards.every(c => c.card) ? 2 : 1) : 0);
  function go(i) { err.textContent = ''; st.step = Math.max(0, Math.min(i, maxStep())); saveDraft(st); render(); }

  function render() {
    err.textContent = '';
    try {
      fitCards();
      if (st.step > maxStep()) st.step = maxStep();
      [renderSpread, renderCards, renderReflect][st.step]();
      saveSoon();
    } catch (e) {
      console.error('draft render failed, starting fresh', e);
      clearDraft();
      st = fresh(); resumed = false;
      fitCards(); renderSpread();
    }
  }

  // ---- step 1
  function renderSpread() {
    const title = h('input', { id: 'nr-title', value: st.title, maxLength: 80, placeholder: 'e.g. Sunday morning check-in', oninput: e => { st.title = e.target.value; saveSoon(); } });
    const q = h('textarea', { id: 'nr-question', rows: 2, maxLength: 300, placeholder: 'What did you ask the cards? (optional)', oninput: e => { st.question = e.target.value; saveSoon(); } }, st.question);
    const spreadBtns = SPREADS.map(s => h('button', { class: `chip${st.spread === s.id ? ' on' : ''}`, onclick: () => { st.spread = s.id; sfx('click'); fitCards(); render(); } }, s.name));
    const preview = spreadView(st.spread, st.cards.map((c, i) => ({ ...c, card: null, label: positions()[i].label })), { maxW: 300 });
    preview.querySelectorAll('canvas').forEach(c => { c.style.width = `${c.width / 2}px`; c.style.height = `${c.height / 2}px`; });
    p.setBody(stepper(), h('div', { class: 'stack' },
      h('label', { class: 'field' }, 'Title', title),
      h('label', { class: 'field' }, 'Your question', q),
      h('div', {}, h('div', { class: 'px', style: { marginBottom: '6px' } }, 'Spread'), h('div', { class: 'chips' }, spreadBtns)),
      st.spread === 'custom' ? h('label', { class: 'field' }, 'How many cards?', h('select', { id: 'nr-n', onchange: e => { st.customN = Number(e.target.value); fitCards(); render(); } },
        Array.from({ length: 12 }, (_, i) => h('option', { value: i + 1, selected: st.customN === i + 1 }, String(i + 1))))) : null,
      h('div', { style: { overflowX: 'auto', transform: 'scale(1)', transformOrigin: 'left top' } }, miniSpread())));
    p.setFoot(err, h('button', { class: 'btn ghost', onclick: () => { clearTimeout(saveT); clearDraft(); st = null; closePanel(); } }, 'Discard'),
      h('button', { class: 'btn primary', onclick: () => { if (!st.title.trim()) { err.textContent = 'Give your reading a title first.'; title.focus(); sfx('error'); return; } st.step = 1; sfx('card'); render(); } }, 'Choose cards →'));
    title.focus();
  }
  function miniSpread() {
    const pos = positions();
    const maxX = Math.max(...pos.map(p => p.x)) + 1, maxY = Math.max(...pos.map(p => p.y)) + 1;
    const W = 30, H = 46;
    const box = h('div', { style: { position: 'relative', width: `${maxX * (W + 8)}px`, height: `${maxY * (H + 8)}px`, margin: '8px 0' }, 'aria-hidden': 'true' });
    // numbered slots; the position names are listed underneath in readable text
    pos.forEach((p, i) => box.append(h('div', { style: { position: 'absolute', left: `${p.x * (W + 8)}px`, top: `${p.y * (H + 8)}px`, width: `${W}px`, height: `${H}px`, border: '2px dashed #8a7a9a', borderRadius: '3px', transform: p.rot ? 'rotate(90deg)' : '', background: '#2b2138', display: 'grid', placeItems: 'center', zIndex: p.rot ? 2 : 1 } },
      h('span', { class: 'px', style: { fontSize: '14px', color: '#f2d36b', transform: p.rot ? 'rotate(-90deg)' : '' } }, String(i + 1)))));
    return h('div', {}, box, pos.length > 1 ? h('ol', { class: 'pos-list' }, pos.map(p => h('li', {}, p.label))) : h('p', { class: 'small muted', style: { margin: '2px 0 0' } }, pos[0].label));
  }

  // ---- step 2
  function renderCards() {
    const pos = positions();
    const strip = h('div', { class: 'slots-strip' }, st.cards.map((c, i) => h('button', { class: `slot-btn${st.cur === i ? ' cur' : ''}`, onclick: () => { st.cur = i; sfx('flip'); render(); } },
      cardPic(c.card, 1, c.reversed), h('span', { class: 'lbl' }, st.spread === 'custom' ? (c.label || pos[i].label) : pos[i].label))));
    const cur = st.cards[st.cur];
    const used = new Set(st.cards.map(c => c.card).filter(Boolean));
    const filters = [['all', 'All'], ['major', 'Major'], ...SUITS.map(s => [s.id, s.name])];
    const search = h('input', { id: 'nr-search', placeholder: 'Search cards…', value: st.q, oninput: e => { st.q = e.target.value; renderGrid(); } });
    const grid = h('div', { class: 'card-picker' });
    function renderGrid() {
      const q = st.q.trim().toLowerCase();
      const list = CARDS.filter(c => (st.filter === 'all' || (st.filter === 'major' ? c.arcana === 'major' : c.suit === st.filter)) && (!q || c.name.toLowerCase().includes(q)));
      grid.replaceChildren(...list.map(c => h('button', { class: `card-pick${used.has(c.id) && cur.card !== c.id ? ' used' : ''}`, title: `${c.name}: ${c.up}`, onclick: () => pick(c.id) }, cardPic(c.id, 1), h('span', { class: 'nm' }, c.name))));
    }
    function pick(id) {
      const gi = [...grid.children].findIndex(b => b === document.activeElement);
      if (gi >= 0) st.refocus = gi;
      cur.card = id; st.last = st.cur; sfx('card');
      const next = st.cards.findIndex((c, i) => !c.card && i > st.cur);
      const any = st.cards.findIndex(c => !c.card);
      st.cur = next >= 0 ? next : any >= 0 ? any : st.cur;
      saveDraft(st); render();
    }
    const curCard = cur.card ? CARD_BY_ID[cur.card] : null;
    // "Reversed" flips the card in this slot, or the card you just placed if this slot is still empty.
    const flipI = cur.card ? st.cur : st.cards[st.last]?.card ? st.last : -1;
    const flipC = st.cards[flipI];
    p.setBody(stepper(), strip,
      h('div', { class: 'row', style: { justifyContent: 'space-between', margin: '4px 0 10px' } },
        h('div', {}, h('div', { class: 'px' }, `${st.spread === 'custom' ? `Card ${st.cur + 1}` : pos[st.cur].label}: ${curCard ? curCard.name : 'choose a card'}`), curCard ? h('div', { class: 'small muted' }, cur.reversed ? curCard.rev : curCard.up) : null),
        h('div', { class: 'row' },
          st.spread === 'custom' ? h('input', { id: 'nr-label', placeholder: 'Position name', value: cur.label || '', style: { width: '150px' }, oninput: e => { cur.label = e.target.value; saveSoon(); } }) : null,
          h('button', { class: `chip${flipC?.reversed ? ' on' : ''}`, disabled: !flipC, title: flipC ? `Reverse ${CARD_BY_ID[flipC.card].name}` : 'Pick a card first', onclick: () => { flipC.reversed = !flipC.reversed; sfx('flip'); saveSoon(); render(); } }, flipC && flipI !== st.cur ? `⟲ Reverse ${CARD_BY_ID[flipC.card].name}` : '⟲ Reversed'),
          cur.card ? h('button', { class: 'chip', onclick: () => { cur.card = null; cur.reversed = false; render(); } }, 'Clear') : null)),
      h('div', { class: 'row', style: { marginBottom: '8px' } }, h('div', { class: 'chips' }, filters.map(([id, name]) => h('button', { class: `chip${st.filter === id ? ' on' : ''}`, onclick: () => { st.filter = id; renderGrid(); render(); } }, name))), h('div', { style: { flex: '1 1 160px' } }, search)),
      grid);
    renderGrid();
    grid.addEventListener('keydown', e => {
      const btns = [...grid.children], i = btns.indexOf(document.activeElement);
      if (i < 0 || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const cols = Math.max(1, btns.filter(b => b.offsetTop === btns[0].offsetTop).length);
      const j = { ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - cols, ArrowDown: i + cols, Home: 0, End: btns.length - 1 }[e.key];
      btns[Math.max(0, Math.min(btns.length - 1, j))]?.focus();
    });
    if (st.refocus != null) { const b = grid.children[Math.min(st.refocus, grid.children.length - 1)]; st.refocus = null; requestAnimationFrame(() => b?.focus({ preventScroll: true })); }
    const remaining = st.cards.filter(c => !c.card).length;
    p.setFoot(err,
      h('button', { class: 'btn ghost', onclick: () => go(0) }, '← Spread'),
      h('button', { class: 'btn', title: 'Shuffle the deck and draw the remaining cards at random', onclick: () => drawForMe() }, remaining ? `🂠 Draw ${remaining} for me` : '🂠 Redraw all'),
      h('button', { class: 'btn primary', disabled: !!remaining, onclick: () => { st.step = 2; sfx('card'); render(); } }, remaining ? `${remaining} to choose` : 'Reflect →'));
  }
  function drawForMe() {
    const remaining = st.cards.filter(c => !c.card).length;
    if (!remaining) st.cards.forEach(c => { c.card = null; c.reversed = false; });
    const used = new Set(st.cards.map(c => c.card).filter(Boolean));
    const deck = CARDS.map(c => c.id).filter(id => !used.has(id));
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const empties = st.cards.map((c, i) => c.card ? -1 : i).filter(i => i >= 0);
    empties.forEach((idx, k) => setTimeout(() => {
      if (!st || !p.isOpen() || !st.cards[idx]) return;
      st.cards[idx].card = deck[k]; st.cards[idx].reversed = Math.random() < 0.25; st.cur = idx; sfx('card');
      if (p.isOpen() && st.step === 1) render();
      if (k === empties.length - 1) saveDraft(st);
    }, 160 + k * 220));
  }

  // ---- step 3
  function renderReflect() {
    const pos = positions();
    const photoIn = h('input', { type: 'file', accept: 'image/*', id: 'nr-photo', style: { display: 'none' }, onchange: async e => {
      const f = e.target.files[0]; if (!f) return;
      try { st.photo = await shrinkPhoto(f); render(); } catch { err.textContent = 'Could not read that image.'; }
    } });
    p.setBody(stepper(),
      h('div', { style: { overflowX: 'auto' } }, spreadView(st.spread, st.cards.map((c, i) => ({ ...c, label: st.spread === 'custom' ? (c.label || pos[i].label) : pos[i].label })), { maxW: Math.min(760, innerWidth - 60), onSlot: i => { st.cur = i; go(1); } })),
      h('div', { class: 'card-list', style: { marginTop: '12px' } }, st.cards.map((c, i) => {
        const card = CARD_BY_ID[c.card];
        return h('div', { class: 'card-row' }, cardPic(c.card, 1, c.reversed),
          h('div', { class: 'stack', style: { gap: '4px' } }, h('div', { class: 'meta' }, st.spread === 'custom' ? (c.label || pos[i].label) : pos[i].label),
            h('h4', {}, card.name, c.reversed ? ' (reversed)' : ''), h('div', { class: 'kw' }, c.reversed ? card.rev : card.up),
            h('textarea', { id: `nr-note-${i}`, rows: 2, maxLength: 1000, placeholder: 'What does this card say to you here?', oninput: e => { c.note = e.target.value; saveSoon(); } }, c.note || '')));
      })),
      h('div', { class: 'stack', style: { marginTop: '14px' } },
        h('label', { class: 'field' }, 'Overall reflection', h('textarea', { id: 'nr-interp', rows: 5, maxLength: 6000, placeholder: 'Pull the threads together…', oninput: e => { st.interpretation = e.target.value; saveSoon(); } }, st.interpretation)),
        h('div', {}, h('div', { class: 'px', style: { marginBottom: '6px' } }, 'Mood'), h('div', { class: 'chips' }, MOODS.map(m => h('button', { class: `chip${st.mood === m ? ' on' : ''}`, onclick: () => { st.mood = st.mood === m ? null : m; render(); } }, m)))),
        h('label', { class: 'field' }, 'Deck used (optional)', h('input', { id: 'nr-deck', maxLength: 40, value: st.deck || '', list: 'nr-decks', placeholder: 'e.g. Rider–Waite, Wild Unknown…', oninput: e => { st.deck = e.target.value; saveSoon(); } }), deckList('nr-decks')),
        h('div', {}, h('div', { class: 'px', style: { marginBottom: '6px' } }, 'Photo of your spread (optional)'),
          st.photo ? h('div', {}, h('img', { class: 'photo', src: st.photo, alt: 'Your spread photo', style: { maxHeight: '240px' } }), h('button', { class: 'btn small ghost', onclick: () => { st.photo = null; render(); } }, 'Remove photo'))
            : h('button', { class: 'btn', onclick: () => photoIn.click() }, '📷 Add photo'), photoIn)));
    const post = h('button', { class: 'btn primary', onclick: async () => {
      post.disabled = true; err.textContent = '';
      try {
        const res = await api.postReading({ title: st.title, question: st.question, spread: st.spread, cards: st.cards, interpretation: st.interpretation, mood: st.mood, deck: st.deck, photo: st.photo });
        rememberDeck(st.deck);
        clearTimeout(saveT); clearDraft(); st = null;
        sfx('post');
        closePanel();
        if (res.reward) game.bumpStones(res.reward, 'for your reading');
        else toast({ title: 'Reading posted ✦', text: `You've had today's ${REWARDS.readingDailyCap} rewarded readings. It still counts toward milestones!` });
        if (res.unlocked?.length) game.showUnlocks(res.unlocked);
        await game.refreshMe();
        game.latest.set(game.me.id, (await api.reading(res.id)).title);
        setTimeout(() => openReading(game, res.id), 400);
      } catch (e) { err.textContent = e.message; post.disabled = false; sfx('error'); }
    } }, '✦ Post reading');
    p.setFoot(err, h('button', { class: 'btn ghost', onclick: () => go(1) }, '← Cards'), post);
  }
  render();
}

/** Load and sanitise a saved draft; anything odd (old ids, wrong types) is dropped, never trusted. */
function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
    const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
    const spread = typeof d.spread === 'string' && Object.hasOwn(SPREAD_BY_ID, d.spread) ? d.spread : 'ppf';
    const cards = Array.isArray(d.cards) ? d.cards.slice(0, 12).map(c => ({
      card: c && typeof c.card === 'string' && Object.hasOwn(CARD_BY_ID, c.card) ? c.card : null,
      reversed: !!c?.reversed, note: str(c?.note, 1000), label: str(c?.label, 40),
    })) : [];
    const seen = new Set(); for (const c of cards) { if (c.card && seen.has(c.card)) c.card = null; if (c.card) seen.add(c.card); }
    return {
      step: [0, 1, 2].includes(d.step) ? d.step : 0, title: str(d.title, 80), question: str(d.question, 300), spread,
      customN: Number.isInteger(d.customN) && d.customN >= 1 && d.customN <= 12 ? d.customN : 3, cards, cur: 0,
      interpretation: str(d.interpretation, 6000), mood: MOODS.includes(d.mood) ? d.mood : null, deck: str(d.deck, 40),
      photo: typeof d.photo === 'string' && d.photo.startsWith('data:image/') ? d.photo : null,
      filter: typeof d.filter === 'string' && (['all', 'major'].includes(d.filter) || SUITS.some(s => s.id === d.filter)) ? d.filter : 'all', q: str(d.q, 40),
    };
  } catch { clearDraft(); return null; }
}
function saveDraft(st) { if (!st || !(st.title || st.question || st.cards?.some(c => c.card) || st.interpretation)) return; try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...st, photo: st.photo && st.photo.length < 1.5e6 ? st.photo : null })); } catch {} }
function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch {} }

/** Resize a photo client-side to ≤1600px JPEG so uploads stay small. */
function shrinkPhoto(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * s), height: Math.round(img.height * s) });
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      res(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}

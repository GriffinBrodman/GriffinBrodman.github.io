// Card of the day: one draw per day (+◆), a line about what it means, and what everyone else drew.
import { h, fill, pic, panel, closePanel, toast } from './dom.js';
import { api } from '../api.js';
import { cardSprite, cardBack } from '../art/cards.js';
import { characterSprite } from '../art/character.js';
import { CARD_BY_ID } from '../shared/tarot.js';
import { REWARDS } from '../shared/economy.js';
import { sfx } from '../engine/audio.js';

export function openDaily(game) {
  const p = panel({ id: 'daily', title: 'Card of the day', center: true });
  const friends = h('div', { class: 'stack', style: { gap: '6px' } });
  const history = h('div', { class: 'daily-hist' });

  function renderFriends() {
    const drawn = game.players.filter(pl => pl.id !== game.me.id && pl.daily);
    fill(friends, h('h3', { style: { margin: '14px 0 2px' } }, 'The coven today'),
      drawn.length ? drawn.map(pl => { const c = CARD_BY_ID[pl.daily.card]; return h('div', { class: 'daily-friend' },
        pic(characterSprite(pl.avatar, 'down', 0), 1), pic(cardSprite(pl.daily.card), 1, `card-img${pl.daily.reversed ? ' rev' : ''}`),
        h('div', {}, h('b', {}, pl.name), h('div', { class: 'small' }, `${c.name}${pl.daily.reversed ? ' (reversed)' : ''}`), pl.daily.note ? h('div', { class: 'small muted', style: { fontStyle: 'italic' } }, `“${pl.daily.note}”`) : null)); })
        : h('p', { class: 'muted small', style: { margin: 0 } }, 'Nobody else has drawn yet today.'));
  }
  async function renderHistory() {
    try {
      const today = game.me.daily?.at;
      const list = (await api.dailyHistory()).filter(d => d.at !== today).slice(0, 7);
      fill(history, list.length ? [h('h3', { style: { margin: '14px 0 4px' } }, 'Your last few'), h('div', { class: 'row', style: { gap: '6px', flexWrap: 'wrap' } },
        list.map(d => { const el = pic(cardSprite(d.card), 1, `card-img${d.reversed ? ' rev' : ''}`); el.title = `${d.day}: ${CARD_BY_ID[d.card].name}${d.note ? ` · ${d.note}` : ''}`; el.setAttribute('role', 'img'); el.setAttribute('aria-label', el.title); return el; }))] : null);
    } catch {}
  }

  function render() {
    const d = game.me.daily;
    if (!d) {
      const back = pic(cardBack(), 3, 'card-img daily-card');
      p.setBody(h('div', { class: 'daily' },
        h('p', { class: 'muted', style: { margin: 0 } }, `One card, once a day. Sit with it for a moment. (+◆${REWARDS.daily})`),
        h('button', { class: 'daily-draw', 'aria-label': "Draw today's card", onclick: draw }, back),
        h('button', { class: 'btn primary', onclick: draw }, "🂠 Draw today's card")), friends, history);
      return;
    }
    const c = CARD_BY_ID[d.card];
    const note = h('input', { id: 'daily-note', maxLength: 200, value: d.note || '', placeholder: 'What might it mean for today?' });
    const save = h('button', { class: 'btn', onclick: async () => {
      try { game.me.daily = await api.dailyNote(note.value); sfx('pop'); toast({ title: 'Noted ✦', text: 'Friends can see it today.' }); } catch (e) { toast({ title: 'Could not save', text: e.message }); }
    } }, 'Save note');
    note.addEventListener('keydown', e => { if (e.key === 'Enter') save.click(); });
    p.setBody(h('div', { class: 'daily' },
      pic(cardSprite(d.card), 3, `card-img daily-card flip-in${d.reversed ? ' rev' : ''}`),
      h('h3', { style: { margin: '6px 0 0' } }, c.name, d.reversed ? ' (reversed)' : ''),
      h('p', { class: 'kw', style: { margin: 0, textAlign: 'center' } }, d.reversed ? c.rev : c.up),
      h('div', { class: 'row', style: { width: '100%' } }, h('div', { style: { flex: 1 } }, note), save)), friends, history);
  }

  async function draw() {
    sfx('card');
    try {
      const res = await api.drawDaily();
      game.me.daily = { card: res.card, reversed: res.reversed, note: res.note, at: res.at };
      const meP = game.players.find(pl => pl.id === game.me.id); if (meP) meP.daily = game.me.daily;
      render(); sfx('flip');
      requestAnimationFrame(() => document.getElementById('daily-note')?.focus({ preventScroll: true }));
      if (res.reward) game.bumpStones(res.reward, 'for your card of the day');
      if (res.unlocked?.length) game.showUnlocks(res.unlocked);
      game.refreshMe(); game.renderHud?.();
    } catch (e) { toast({ title: 'The deck is shy', text: e.message }); sfx('error'); }
  }
  render(); renderFriends(); renderHistory();
}

/** Shown once, right after a new witch makes their character. */
export function openWelcome(game) {
  panel({ id: 'welcome', title: `Welcome to the Coven, ${game.me.name}`, center: true, body: h('div', { class: 'stack welcome' },
    h('p', { style: { margin: 0 } }, 'This is a little house for five friends who read tarot.'),
    h('div', { class: 'welcome-row' }, h('span', { class: 'big' }, '✦'), h('div', {}, h('b', {}, 'Post your readings. '), 'Pick a spread, lay out your cards, write what you see. Friends can comment.')),
    h('div', { class: 'welcome-row' }, h('span', { class: 'big' }, '◆'), h('div', {}, h('b', {}, 'Earn Moonstones. '), `Readings +${REWARDS.reading}, thoughtful comments on friends' readings +${REWARDS.comment}, card of the day +${REWARDS.daily}.`)),
    h('div', { class: 'welcome-row' }, h('span', { class: 'big' }, '⌂'), h('div', {}, h('b', {}, 'Make your room yours. '), 'Buy and unlock furniture and clothes. Your friends wander the house even when they’re away.'))),
  foot: [
    h('button', { class: 'btn ghost', onclick: () => closePanel() }, 'Look around'),
    h('button', { class: 'btn primary', onclick: () => openDaily(game) }, "🂠 Draw today's card"),
  ] });
}

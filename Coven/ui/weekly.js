// The Coven Spread: one shared five-card spread a week, drawn together.
import { h, fill, pic, panel, toast } from './dom.js';
import { api } from '../api.js';
import { cardSprite, cardBack } from '../art/cards.js';
import { characterSprite } from '../art/character.js';
import { CARD_BY_ID } from '../shared/tarot.js';
import { REWARDS } from '../shared/economy.js';
import { sfx } from '../engine/audio.js';

const fmtWeek = w => { const [y, m, d] = w.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };

export async function openWeekly(game, { week = null, back } = {}) {
  const self = () => openWeekly(game, { week, back });
  const p = panel({ id: 'weekly', title: 'The Coven Spread', wide: true, back, body: h('p', { class: 'muted' }, 'Laying out the cloth…') });
  let w;
  const live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
  try { w = await api.weekly(week); } catch (e) { p.setBody(h('p', { class: 'err' }, e.message)); return; }
  render(null);

  function render(fresh) {
    const mine = w.draws.find(d => d.playerId === game.me.id);
    const slots = h('div', { class: 'weekly-spread' }, w.positions.map((label, i) => {
      const d = w.draws.find(x => x.pos === i), who = d && game.playerById(d.playerId), c = d && CARD_BY_ID[d.card];
      return h('div', { class: `wslot${d ? ' filled' : ''}`, 'aria-label': d ? `${label}: ${c.name}${d.reversed ? ' reversed' : ''}, drawn by ${who?.name ?? 'someone'}${d.note ? `. “${d.note}”` : ''}` : `${label}: not drawn yet`, role: 'group' },
        h('div', { class: 'px small wlabel' }, label),
        pic(d ? cardSprite(d.card) : cardBack(), 2, `card-img${d?.reversed ? ' rev' : ''}${fresh === i ? ' flip-in' : ''}${d ? '' : ' wait'}`),
        d ? h('div', { class: 'small' }, h('b', {}, c.name), d.reversed ? ' (rev.)' : '') : h('div', { class: 'small muted' }, 'waiting…'),
        d ? h('div', { class: 'wwho small muted' }, who ? pic(characterSprite(who.avatar, 'down', 0), 1) : null, who?.name ?? 'Someone') : null,
        d?.note ? h('div', { class: 'small wnote' }, `“${d.note}”`) : null);
    }));
    const n = w.draws.length;
    const missing = w.current && !w.complete ? game.players.filter(pl => !w.draws.some(d => d.playerId === pl.id)).map(pl => pl.id === game.me.id ? 'you' : pl.name) : [];
    const status = w.complete ? h('div', { class: 'wdone' }, `✦ Complete! Everyone who drew got +◆${REWARDS.weeklyDone}.`)
      : h('div', { class: 'small muted' }, `${n} of ${w.needed} drawn${missing.length ? ` · still to draw: ${missing.join(', ')}` : ''}. When ${w.needed} have drawn, each of you gets +◆${REWARDS.weeklyDone}.`);
    let action = null;
    if (w.current && !mine && n < w.positions.length) {
      action = h('button', { class: 'btn primary', onclick: draw }, `🂠 Draw for “${w.positions[w.positions.findIndex((_, i) => !w.draws.some(d => d.pos === i))]}” (+◆${REWARDS.weekly})`);
    } else if (w.current && mine) {
      const note = h('input', { id: 'weekly-note', 'aria-label': 'Your note for the coven', maxLength: 200, value: mine.note || '', placeholder: 'What does your card say to the coven?' });
      const save = h('button', { class: 'btn', onclick: async () => {
        try { w = await api.weeklyNote(note.value); sfx('pop'); toast({ title: 'Noted ✦', text: 'The coven can read it.' }); render(null); } catch (e) { toast({ title: 'Could not save', text: e.message }); }
      } }, 'Save note');
      note.addEventListener('keydown', e => { if (e.key === 'Enter') save.click(); });
      action = h('div', { class: 'row', style: { width: '100%' } }, h('div', { style: { flex: 1 } }, note), save);
    }
    const past = w.past.length ? h('div', {}, h('h3', { style: { margin: '16px 0 6px' } }, 'Past weeks'),
      h('div', { class: 'chips' }, (w.current ? [] : [{ week: null, label: 'This week' }]).concat(w.past.filter(x => x.week !== w.week).map(x => ({ week: x.week, label: `${fmtWeek(x.week)}${x.complete ? ' ✦' : ` · ${x.n}/5`}` })))
        .map(x => h('button', { class: 'chip', onclick: () => openWeekly(game, { week: x.week, back: self }) }, x.label)))) : null;
    p.setTitle(w.current ? 'The Coven Spread' : `The Coven Spread · week of ${fmtWeek(w.week)}`);
    p.setBody(
      h('p', { class: 'weekly-q' }, `“${w.theme}”`),
      h('p', { class: 'small muted', style: { marginTop: 0 } }, w.current ? 'One shared spread a week. Each witch draws one card for the next open place.' : 'A spread the coven drew together.'),
      slots, status, live, action ? h('div', { style: { marginTop: '10px' } }, action) : null, past);
    if (fresh != null) requestAnimationFrame(() => document.getElementById('weekly-note')?.focus());
  }

  async function draw(e) {
    e.currentTarget.disabled = true; sfx('card');
    try {
      const res = await api.drawWeekly();
      w = res; render(res.drew.pos); sfx('flip');
      live.textContent = `You drew ${CARD_BY_ID[res.drew.card].name}${res.drew.reversed ? ', reversed,' : ''} for ${w.positions[res.drew.pos]}.${res.completed ? ' The spread is complete!' : ''}`;
      game.bumpStones(res.reward, res.completed ? 'and the spread is complete ✦' : 'for the Coven Spread');
      if (res.unlocked?.length) game.showUnlocks(res.unlocked);
      await game.refreshMe();
    } catch (x) { toast({ title: 'Could not draw', text: x.message }); sfx('error'); render(null); }
  }
}

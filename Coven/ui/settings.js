import { h, panel, closePanel, toast } from './dom.js';
import { api, resetDemo } from '../api.js';
import { audioSettings, setAudio, sfx } from '../engine/audio.js';
import { uiPrefs, setPref } from './prefs.js';

export function openSettings(game) {
  const a = audioSettings();
  const status = h('input', { id: 'set-status', maxLength: 60, value: game.me.status || '', placeholder: 'e.g. obsessed with the Three of Cups' });
  const pct = v => `${Math.round(v * 100)}%`;
  const slider = (k, label) => h('label', { class: 'field' }, label, h('input', { type: 'range', id: `set-${k}`, min: 0, max: 1, step: 0.05, value: a[k], 'aria-valuetext': pct(a[k]), oninput: e => { const v = Number(e.target.value); e.target.setAttribute('aria-valuetext', pct(v)); setAudio(k, v); if (k === 'sfx') sfx('click'); } }));
  const ui = uiPrefs();
  const sizes = h('div', { class: 'chips', role: 'group', 'aria-label': 'Text size' }, [[1, 'Normal'], [1.15, 'Large'], [1.3, 'Larger']].map(([v, n]) =>
    h('button', { class: `chip${ui.textScale === v ? ' on' : ''}`, onclick: e => { setPref('textScale', v); sizes.querySelectorAll('.chip').forEach(c => { const on = c === e.currentTarget; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); } }, n)));
  panel({ id: 'settings', title: 'Settings', center: true, body: h('div', { class: 'stack' },
    h('label', { class: 'field' }, 'Status (your avatar says this sometimes)', status),
    slider('music', 'Music'), slider('sfx', 'Sound effects'),
    h('div', { class: 'field' }, 'Text size', sizes),
    h('label', { class: 'row' }, h('input', { type: 'checkbox', id: 'set-motion', checked: !!ui.reduceMotion, onchange: e => setPref('reduceMotion', e.target.checked) }), 'Reduce motion (no drifting particles or animations)'),
    h('label', { class: 'row' }, h('input', { type: 'checkbox', id: 'set-names', checked: !!game.showNames, onchange: e => { game.showNames = e.target.checked; } }), 'Always show names above friends'),
    h('p', { class: 'small muted', style: { margin: 0 } }, 'Move with WASD or arrow keys, or click/tap where to walk. Click friends to see their profile, furniture to sit or use it.'),
  ), foot: [
    h('button', { class: 'btn ghost', onclick: () => { if (confirm('Erase this demo world and start fresh?')) resetDemo(); } }, 'Reset demo'),
    h('button', { class: 'btn ghost', onclick: async () => { await api.logout().catch(() => {}); location.reload(); } }, 'Log out'),
    h('button', { class: 'btn primary', onclick: async () => {
      try { await api.setStatus(status.value); game.me.status = status.value; closePanel(); toast({ title: 'Saved' }); } catch (e) { toast({ title: 'Could not save', text: e.message }); }
    } }, 'Save'),
  ] });
}

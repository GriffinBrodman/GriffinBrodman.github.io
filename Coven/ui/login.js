import { h, pic } from './dom.js';
import { api } from '../api.js';
import { characterSprite } from '../art/character.js';
import { DEFAULT_AVATAR } from '../shared/economy.js';

export function showLogin(game, done) {
  const err = h('div', { class: 'err', role: 'alert' });
  const name = h('input', { id: 'login-name', autocomplete: 'username', required: true, maxLength: 20 });
  const pass = h('input', { id: 'login-pass', type: 'password', autocomplete: 'current-password', placeholder: 'anything (demo)' });
  const btn = h('button', { class: 'btn primary', type: 'submit' }, 'Come inside');
  const trio = h('div', { class: 'row', style: { justifyContent: 'center', gap: '4px' } },
    pic(characterSprite({ ...DEFAULT_AVATAR, hat: 'hat_witch', hair: 'long', hairColor: 0 }, 'down', 0), 3),
    pic(characterSprite({ ...DEFAULT_AVATAR, skin: 5, hair: 'curly', hairColor: 7, outfit: 'outfit_robe', top: null, bottom: null }, 'down', 0), 3),
    pic(characterSprite({ ...DEFAULT_AVATAR, skin: 1, hair: 'bun', hairColor: 4, top: 'top_sweater', hat: 'hat_flowers' }, 'down', 0), 3));
  const form = h('form', {
    onsubmit: async e => {
      e.preventDefault(); err.textContent = ''; btn.disabled = true;
      try { await api.login(name.value.trim(), pass.value); done(); }
      catch (x) { err.textContent = x.message; btn.disabled = false; pass.select(); }
    },
  }, trio, h('h1', {}, 'The Coven'), h('p', { class: 'sub' }, 'a little house for five witches'),
    h('label', { class: 'field' }, 'Name', name), h('label', { class: 'field' }, 'Password', pass), err, btn,
    h('p', { class: 'muted small', style: { textAlign: 'center', margin: 0 } }, 'Demo: type a new name to move in as the fifth witch, or Ally, Bea, Cass or Dev to visit as them. Everything stays in this browser.'));
  document.body.append(h('div', { class: 'login' }, form));
  name.focus();
}

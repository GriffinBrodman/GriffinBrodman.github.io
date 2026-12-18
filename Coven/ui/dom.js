// Tiny DOM helpers + panels + toasts. All user text goes through textContent (never innerHTML).
import { sfx } from '../engine/audio.js';

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') { el.className = v; if (tag === 'button' && /\bchip\b/.test(v)) el.setAttribute('aria-pressed', String(/\bon\b/.test(v))); }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}

/** Replace an element's children, flattening arrays and dropping null/false. */
export function fill(el, ...kids) { el.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false)); return el; }

/** Visible canvas showing a sprite at an integer scale. */
export function pic(spr, scale = 2, cls = '') {
  const c = h('canvas', { class: cls, width: spr.width * scale, height: spr.height * scale });
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(spr, 0, 0, c.width, c.height);
  return c;
}
/** Fit a sprite into a box (keeps pixels crisp). */
export function picFit(spr, box = 48) {
  const s = Math.max(1, Math.floor(Math.min(box / spr.width, box / spr.height)));
  return pic(spr, s);
}

let open = null;
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const visible = el => el.offsetParent !== null || el === document.activeElement;
/** Keep Tab inside a dialog. */
function trapTab(e, box) {
  if (e.key !== 'Tab') return;
  const list = [...box.querySelectorAll(FOCUSABLE)].filter(visible);
  if (!list.length) { e.preventDefault(); return; }
  const first = list[0], last = list.at(-1);
  if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
}
/** Describe the focused control so it can be found again after a re-render. */
function focusKey(el) { return el && { id: el.id, tag: el.tagName, cls: el.className, text: el.textContent.trim().slice(0, 60) }; }
function refocus(box, k, fallback = true) {
  if (!k || (document.activeElement !== document.body && box.contains(document.activeElement))) return;
  let el = k.id ? box.querySelector(`#${CSS.escape(k.id)}`) : null;
  if (!el) el = [...box.querySelectorAll(k.tag)].find(x => x.textContent.trim().slice(0, 60) === k.text && x.className.split(' ')[0] === k.cls.split(' ')[0]);
  if (!el) el = [...box.querySelectorAll(k.tag)].find(x => x.textContent.trim().slice(0, 60) === k.text);
  if (!el && k.cls) { const same = [...box.querySelectorAll(k.tag)].filter(x => x.className === k.cls); if (same.length === 1) el = same[0]; }
  if (el && !el.disabled) el.focus({ preventScroll: true });
  else if (fallback) box.closest('[role=dialog]')?.focus({ preventScroll: true });
}
/** Run fn, then put focus back on the equivalent control inside box if fn rebuilt it. */
export function keepFocus(box, fn) { const k = box.contains(document.activeElement) && document.activeElement !== box ? focusKey(document.activeElement) : null; fn(); if (k) refocus(box, k, false); }
let activeConfirm = null;
export function confirmOpen() { return !!activeConfirm; }
export function cancelConfirm() { activeConfirm?.(false); }
/** Leave the open panel by `action`, unless its guard (e.g. unsaved edits) says no. */
function leave(action) {
  const g = open?.guard;
  if (!g) return action();
  Promise.resolve(g()).then(ok => { if (ok) { if (open) open.guard = null; action(); } });
}
export function closePanel({ restore = true } = {}) {
  if (!open) return;
  const o = open; open = null;
  o.onClose?.();
  o.root.remove();
  document.dispatchEvent(new CustomEvent('panel', { detail: null }));
  if (restore && o.opener?.isConnected) o.opener.focus({ preventScroll: true });
  else if (restore && o.openerKey) refocus(document.body, o.openerKey, false); // the opener was re-rendered (e.g. the HUD)
}
/** Esc: go back one level if the panel has a back step, else close. */
export function escPanel() {
  if (activeConfirm) return activeConfirm(false);
  if (!open) return;
  const o = open;
  leave(() => { if (o.back) o.back(); else closePanel(); });
}
export function isPanelOpen() { return !!open; }
export function currentPanel() { return open?.id || null; }

/** Open a panel. opts: { id, title, wide, center, body, foot, onClose, noScrim } */
export function panel({ id, title, wide, center, body, foot, onClose, headExtra, back, dismissable = true }) {
  const opener = open ? open.opener : document.activeElement;
  closePanel({ restore: false });
  const root = h('div', { class: 'panel-wrap' });
  const scrim = h('div', { class: 'scrim', onclick: () => dismissable && leave(() => { sfx('close'); closePanel(); }) });
  const bodyEl = h('div', { class: 'panel-body' });
  const footEl = h('div', { class: 'panel-foot' });
  const head = h('div', { class: 'panel-head' }, back ? h('button', { class: 'btn ghost close', 'aria-label': 'Back', onclick: () => leave(() => { sfx('close'); back(); }) }, '←') : null, h('h2', { id: `ph-${id}` }, title), headExtra || null,
    dismissable ? h('button', { class: 'btn ghost close', 'aria-label': 'Close', onclick: () => leave(() => { sfx('close'); closePanel(); }) }, '✕') : null);
  const el = h('section', { class: `panel${wide ? ' wide' : ''}${center ? ' center' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': `ph-${id}`, tabindex: '-1', onkeydown: e => {
    trapTab(e, el);
    // Esc while typing in a field: the global handler ignores fields, so handle it here
    if (e.key === 'Escape' && e.target.closest('input,textarea,select') && !activeConfirm) { e.preventDefault(); e.stopPropagation(); sfx('close'); escPanel(); }
  } }, head, bodyEl, footEl);
  root.append(scrim, el);
  document.getElementById('panel-root').append(root);
  const clean = k => [].concat(k).flat(Infinity).filter(x => x != null && x !== false);
  if (body) bodyEl.append(...clean(body));
  if (foot) footEl.append(...clean(foot)); else footEl.hidden = true;
  open = { id, root, onClose, opener, openerKey: opener && opener !== document.body ? focusKey(opener) : null, back };
  document.dispatchEvent(new CustomEvent('panel', { detail: id }));
  sfx('open');
  requestAnimationFrame(() => { if (!el.contains(document.activeElement)) el.focus({ preventScroll: true }); });
  const keep = fn => { const k = el.contains(document.activeElement) ? focusKey(document.activeElement) : null; fn(); refocus(el, k); };
  const me = open;
  return {
    /** fn returns true/false (or a promise of it): may the panel be left right now? */
    setGuard(fn) { me.guard = fn; },
    el, body: bodyEl, foot: footEl, head,
    setBody(...k) { const top = bodyEl.scrollTop; keep(() => bodyEl.replaceChildren(...clean(k))); bodyEl.scrollTop = this.keepScroll ? top : 0; this.keepScroll = false; },
    setFoot(...k) { const c = clean(k); keep(() => footEl.replaceChildren(...c)); footEl.hidden = !c.length; },
    setTitle(t) { head.querySelector('h2').textContent = t; },
    isOpen: () => open?.root === root,
  };
}

export function toast({ title, text, icon, kind = '', ms = 4200 }) {
  const el = h('div', { class: `toast ${kind}`, role: 'status' }, icon || null, h('div', {}, title ? h('h4', {}, title) : null, text ? h('div', { class: 'small' }, text) : null));
  const box = document.getElementById('toasts');
  box.append(el);
  while (box.children.length > 3) box.firstElementChild.remove(); // never let a backlog cover the screen
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms);
}

export function timeAgo(ms) {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: new Date(ms).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}

export function confirmBox(title, text, okLabel = 'Yes') {
  return new Promise(res => {
    const opener = document.activeElement;
    const root = h('div', { class: 'panel-wrap', style: { zIndex: 25, position: 'fixed', inset: 0 } });
    const done = v => { if (activeConfirm !== done) return; activeConfirm = null; root.remove(); opener?.isConnected && opener.focus({ preventScroll: true }); res(v); };
    activeConfirm = done;
    const ok = h('button', { class: 'btn primary', onclick: () => done(true) }, okLabel);
    const box = h('section', { class: 'panel center', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title, onkeydown: e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } else trapTab(e, box);
    } },
      h('div', { class: 'panel-head' }, h('h2', {}, title)),
      h('div', { class: 'panel-body' }, h('p', {}, text)),
      h('div', { class: 'panel-foot' }, h('button', { class: 'btn ghost', onclick: () => done(false) }, 'Cancel'), ok));
    root.append(h('div', { class: 'scrim', onclick: () => done(false) }), box);
    document.getElementById('panel-root').append(root);
    box.querySelector('.btn.ghost').focus(); // the safe choice is the default: a stray double Enter never spends or deletes
  });
}

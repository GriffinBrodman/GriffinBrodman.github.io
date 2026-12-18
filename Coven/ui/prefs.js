// Display preferences kept on this device: text size and reduced motion.
const KEY = 'coven.ui';
const sysReduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let prefs = { textScale: 1, reduceMotion: sysReduce };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}

export function uiPrefs() { return prefs; }
export function setPref(k, v) {
  prefs = { ...prefs, [k]: v };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {}
  applyPrefs();
}
export function applyPrefs() {
  const s = [1, 1.15, 1.3].includes(prefs.textScale) ? prefs.textScale : 1;
  document.documentElement.style.setProperty('--ui-zoom', String(s));
  document.body?.classList.toggle('reduce-motion', !!prefs.reduceMotion);
}

// Browser stand-in for the few node:crypto calls server/store.js makes. Demo only: every world
// lives in one visitor's own browser, so the password hash just has to round-trip, not resist attack.
class Bytes extends Uint8Array {
  toString(enc) { return enc === 'hex' ? [...this].map(b => b.toString(16).padStart(2, '0')).join('') : super.toString(); }
}
export function randomBytes(n) { return crypto.getRandomValues(new Bytes(n)); }
export function randomInt(max) {
  const lim = Math.floor(0x100000000 / max) * max, a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= lim);
  return a[0] % max;
}
export function scryptSync(pw, salt, len) {
  const out = new Bytes(len), s = [...salt].join(',') + '|' + pw;
  let h = 2166136261;
  for (let i = 0; i < len; i++) { for (let j = 0; j < s.length; j++) h = Math.imul(h ^ s.charCodeAt(j) ^ i, 16777619); out[i] = h >>> 24; }
  return out;
}
export function timingSafeEqual(a, b) { return a.length === b.length && a.every((v, i) => v === b[i]); }

// store.js uses Buffer.from(hex, 'hex') when checking a password
globalThis.Buffer ??= { from: (hex, enc) => (enc === 'hex' ? new Bytes(hex.match(/../g)?.map(x => parseInt(x, 16)) || []) : new TextEncoder().encode(hex)) };

// Procedural audio: WebAudio synth SFX + a soft generative music box. No audio files.
let ctx = null, master, sfxBus, musicBus, delay;
const settings = loadSettings();

function loadSettings() {
  try { return { sfx: 0.6, music: 0.35, ...JSON.parse(localStorage.getItem('coven.audio') || '{}') }; } catch { return { sfx: 0.6, music: 0.35 }; }
}
export function audioSettings() { return { ...settings }; }
export function setAudio(k, v) {
  settings[k] = v;
  try { localStorage.setItem('coven.audio', JSON.stringify(settings)); } catch {}
  if (ctx) { sfxBus.gain.value = settings.sfx; musicBus.gain.value = settings.music; }
}

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = settings.sfx; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = settings.music; musicBus.connect(master);
    delay = ctx.createDelay(1); delay.delayTime.value = 0.33;
    const fb = ctx.createGain(); fb.gain.value = 0.32; const wet = ctx.createGain(); wet.gain.value = 0.35;
    delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(musicBus);
  } catch { ctx = null; }
}

function tone(freq, { at = 0, dur = 0.15, type = 'sine', vol = 0.3, bus, slide = 0, attack = 0.005 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(bus || sfxBus);
  if (bus === musicBus) g.connect(delay);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise({ at = 0, dur = 0.12, vol = 0.15, hp = 1200 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
  s.buffer = buf; s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t);
}

const N = n => 440 * 2 ** ((n - 69) / 12);
export function sfx(name) {
  if (!ctx) return;
  switch (name) {
    case 'click': tone(880, { dur: 0.05, type: 'square', vol: 0.06 }); break;
    case 'open': tone(N(76), { dur: 0.09, type: 'triangle', vol: 0.12 }); tone(N(83), { at: 0.05, dur: 0.12, type: 'triangle', vol: 0.1 }); break;
    case 'close': tone(N(79), { dur: 0.08, type: 'triangle', vol: 0.1 }); tone(N(72), { at: 0.04, dur: 0.1, type: 'triangle', vol: 0.08 }); break;
    case 'card': noise({ dur: 0.09, vol: 0.12, hp: 2500 }); tone(N(88), { at: 0.02, dur: 0.06, type: 'sine', vol: 0.05 }); break;
    case 'flip': noise({ dur: 0.05, vol: 0.1, hp: 3500 }); break;
    case 'place': tone(140, { dur: 0.12, type: 'triangle', vol: 0.25, slide: -60 }); noise({ dur: 0.05, vol: 0.08, hp: 400 }); break;
    case 'pickup': tone(300, { dur: 0.09, type: 'triangle', vol: 0.18, slide: 200 }); break;
    case 'error': tone(220, { dur: 0.12, type: 'square', vol: 0.08 }); tone(185, { at: 0.08, dur: 0.16, type: 'square', vol: 0.08 }); break;
    case 'coin': [84, 88, 91].forEach((n, i) => tone(N(n), { at: i * 0.06, dur: 0.18, type: 'triangle', vol: 0.12 })); break;
    case 'unlock': [72, 76, 79, 84, 88, 91, 96].forEach((n, i) => tone(N(n), { at: i * 0.07, dur: 0.5, type: i % 2 ? 'triangle' : 'sine', vol: 0.12 })); noise({ at: 0.4, dur: 0.4, vol: 0.05, hp: 6000 }); break;
    case 'post': [67, 71, 74, 79].forEach((n, i) => tone(N(n), { at: i * 0.09, dur: 0.4, type: 'sine', vol: 0.15 })); break;
    case 'door': noise({ dur: 0.2, vol: 0.12, hp: 300 }); tone(110, { dur: 0.25, type: 'triangle', vol: 0.15, slide: -30 }); break;
    case 'step': noise({ dur: 0.03, vol: 0.03, hp: 900 }); break;
    case 'pop': tone(N(81), { dur: 0.08, type: 'sine', vol: 0.12, slide: 300 }); break;
  }
}

// ---- music box: slow pentatonic phrases, mode per location
const MODES = {
  courtyard: { root: 62, scale: [0, 2, 4, 7, 9, 12, 14, 16], tempo: 0.62 },
  indoor: { root: 60, scale: [0, 3, 5, 7, 10, 12, 15], tempo: 0.7 },
  room: { root: 65, scale: [0, 2, 4, 7, 9, 12, 14], tempo: 0.75 },
  night: { root: 57, scale: [0, 2, 3, 7, 8, 12, 14, 15], tempo: 0.85 },
};
let musicTimer = null, mode = 'courtyard', step = 0;
export function setMusic(m) { mode = MODES[m] ? m : 'indoor'; }
export function startMusic() {
  if (musicTimer || !ctx) return;
  const tick = () => {
    const M = MODES[mode];
    if (settings.music > 0.001) {
      const phrase = Math.floor(step / 8), i = step % 8;
      const seed = (phrase * 7 + i * 13) % 17;
      if (seed % 3 !== 0 || i === 0) {
        const deg = M.scale[(seed + phrase) % M.scale.length];
        tone(N(M.root + deg), { dur: 1.6, type: 'sine', vol: 0.07, bus: musicBus, attack: 0.01 });
        tone(N(M.root + deg + 12), { dur: 0.7, type: 'triangle', vol: 0.015, bus: musicBus });
      }
      if (i === 0) tone(N(M.root - 12 + M.scale[phrase % 3]), { dur: 3.5, type: 'sine', vol: 0.05, bus: musicBus, attack: 0.2 });
    }
    step++;
    musicTimer = setTimeout(tick, MODES[mode].tempo * 1000);
  };
  tick();
}

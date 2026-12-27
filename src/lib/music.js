// Music made in the browser: one small band per genre, playing whichever genre is hot.
let on = false;
let ac = null;
let out;
let nz;
let hot = 0;
let step = 0;
let at = 0;
let loop = 0;
let gameVisible = false;

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export function setHot(g) {
  if (g == hot) return;
  hot = g;
  if (loop && ac) {
    step = 0;
    at = Math.max(at, ac.currentTime) + 0.35;
    hiss(ac.currentTime, 0.4, 0.22, 900, 'highpass');
  }
}

function tone(t, f, d, v, type, cut, f2, q = 0.7, cut2) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  const l = ac.createBiquadFilter();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d * 0.5);
  l.type = 'lowpass';
  l.Q.value = q;
  l.frequency.setValueAtTime(cut, t);
  if (cut2) l.frequency.exponentialRampToValueAtTime(cut2, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(l).connect(g).connect(out);
  o.start(t);
  o.stop(t + d + 0.02);
}

function pad(t, f, d, v, cut) {
  const g = ac.createGain();
  const l = ac.createBiquadFilter();
  l.type = 'lowpass';
  l.frequency.value = cut;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + 0.12);
  g.gain.setValueAtTime(v, t + d - 0.1);
  g.gain.linearRampToValueAtTime(0.0001, t + d);
  for (const c of [-7, 7]) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = c;
    o.connect(l);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  l.connect(g).connect(out);
}

function hiss(t, d, v, f, type = 'highpass', q = 0.7) {
  const n = ac.createBufferSource();
  const g = ac.createGain();
  const l = ac.createBiquadFilter();
  n.buffer = nz;
  l.type = type;
  l.Q.value = q;
  l.frequency.value = f;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  n.connect(l).connect(g).connect(out);
  n.start(t, 0, d);
}

const kick = (t, v = 0.9, lo = 44) => tone(t, 160, 0.3, v, 'sine', 900, lo);
const clap = (t, v = 0.35) => {
  for (const k of [0, 0.012, 0.024]) hiss(t + k, 0.11, v * 0.6, 1500, 'bandpass', 0.9);
};

const ACID = [33, 33, 45, 33, 36, 33, 33, 48, 33, 34, 33, 45, 33, 43, 36, 33];
const TUMBI = [
  74, 0, 74, 75, 78, 0, 75, 74, 74, 0, 79, 78, 75, 0, 74, 0, 81, 0, 79, 78, 79, 0, 78, 75, 78, 0, 75, 74,
  75, 72, 74, 0,
];

const BAND = [
  {
    b: 122,
    f(s, r, t) {
      const c = [
        [57, 60, 64, 67],
        [53, 57, 60, 64],
        [50, 53, 57, 60],
        [52, 56, 59, 62],
      ][r];
      if (s % 4 == 0) kick(t);
      if (s % 8 == 4) clap(t);
      if (s % 4 == 2) {
        hiss(t, 0.16, 0.2, 7000);
        tone(t, hz(c[0] - 24), 0.2, 0.5, 'square', 420);
      }
      if (s == 15) tone(t, hz(c[0] - 12), 0.12, 0.35, 'square', 420);
      if ([0, 3, 6, 11, 14].includes(s))
        for (const m of c) {
          tone(t, hz(m + 12), 0.2, 0.09, 'square', 1500);
          tone(t, hz(m + 24), 0.12, 0.05, 'sine', 5000);
        }
    },
  },
  {
    b: 136,
    f(s, r, t) {
      if (s % 4 == 0) {
        kick(t, 1, 40);
        hiss(t, 0.02, 0.25, 3000);
      } else tone(t, hz(28), 0.1, 0.4, 'sine', 160);
      if (s % 4 == 2) hiss(t, 0.05, 0.24, 9000);
      if (s % 2) hiss(t, 0.02, 0.09, 10000);
      if (r == 3 && s > 11) hiss(t, 0.07, 0.2, 2600, 'bandpass', 6);
      const n = ACID[s];
      tone(t, hz(n + 12), 0.13, 0.2, 'sawtooth', 500 + r * 650 + (s % 5) * 260, 0, 13, 180);
    },
  },
  {
    b: 116,
    f(s, r, t) {
      const c = [
        [57, 60, 64],
        [50, 54, 57],
        [55, 59, 62],
        [48, 52, 55],
      ][r];
      const m = [
        [76, 74, 72, 71],
        [69, 72, 74, 78],
        [74, 71, 74, 79],
        [76, 79, 76, 72],
      ][r];
      if (s % 4 == 0) kick(t, 0.8);
      if (s % 8 == 4) clap(t, 0.4);
      hiss(t, 0.03, s % 4 == 2 ? 0.16 : 0.06, 8000);
      if (s % 4 == 2) hiss(t, 0.14, 0.12, 6500);
      if (s % 2 == 0) tone(t, hz(c[0] - 24 + (s % 4 ? 12 : 0)), 0.16, 0.5, 'sawtooth', 650);
      if ([2, 3, 6, 7, 10, 11, 14].includes(s))
        for (const k of c) tone(t, hz(k + 12), 0.045, 0.09, 'sawtooth', 3800);
      if (s == 0) for (const k of c) pad(t, hz(k + 12), (60 / 116) * 4, 0.035, 2400);
      if (s % 4 == 0) pad(t, hz(m[s / 4]), 0.48, 0.05, 3600);
    },
  },
  {
    b: 98,
    f(s, r, t) {
      if ([0, 3, 6, 10, 11].includes(s)) {
        tone(t, 115, 0.3, 0.95, 'sine', 700, 58);
        hiss(t, 0.03, 0.15, 500, 'bandpass');
      }
      if ([2, 4, 7, 8, 12, 14, 15].includes(s)) {
        tone(t, 430, 0.07, s % 4 ? 0.22 : 0.34, 'triangle', 2500, 310);
        hiss(t, 0.05, s % 4 ? 0.13 : 0.24, 2300, 'bandpass', 2);
      }
      if (s % 8 == 4) clap(t, 0.4);
      if (s % 2 == 0) hiss(t, 0.03, 0.08, 9500);
      if (s == 0) for (const k of [50, 57]) pad(t, hz(k), (60 / 98) * 4, 0.05, 1100);
      const n = TUMBI[s + (r % 2) * 16];
      if (n) {
        tone(t, hz(n), 0.22, 0.2, 'sawtooth', 4200, 0, 5, 900);
        tone(t, hz(n + 12), 0.08, 0.08, 'square', 6000);
      }
    },
  },
];

function beat() {
  const g = BAND[hot];
  const s = step % 16;
  const w = 60 / g.b / 4;
  g.f(s, Math.floor(step / 16) % 4, at + (hot == 3 && s % 2 ? w * 0.22 : 0));
  at += w;
  step++;
}

function wire() {
  out = ac.createGain();
  out.gain.value = 0.34;
  out.connect(ac.createDynamicsCompressor()).connect(ac.destination);
  nz = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
  const d = nz.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

export function play() {
  try {
    if (!ac) {
      ac = new AudioContext();
      wire();
    }
    ac.resume();
    clearInterval(loop);
    step = 0;
    at = ac.currentTime + 0.05;
    loop = setInterval(() => {
      if (at < ac.currentTime) at = ac.currentTime + 0.02;
      while (at < ac.currentTime + 0.15) beat();
    }, 40);
  } catch {}
}

export function stop() {
  clearInterval(loop);
  loop = 0;
}

export function warm() {
  if (on && !ac) {
    play();
    stop();
  }
}

export function blip(id) {
  if (on && ac)
    try {
      const t = ac.currentTime;
      (id == 'gig' ? [72, 76, 79, 84] : id == 'turn' ? [79, 84] : id == 'usb' ? [64, 58] : [76]).forEach(
        (m, i) => tone(t + i * 0.07, hz(m), 0.16, 0.16, 'triangle', 4000),
      );
    } catch {}
}

export const isSoundOn = () => on;
export function setSoundOn(v) {
  on = Boolean(v);
}
export function toggleSound() {
  on = !on;
  on ? play() : stop();
  return on;
}
export function setGameVisible(v) {
  gameVisible = Boolean(v);
}
export function unlockAudio() {
  if (on && ac && ac.state == 'suspended') ac.resume();
  if (on && gameVisible && !loop) play();
}

document.addEventListener('visibilitychange', () => {
  if (ac) document.hidden ? stop() : on && gameVisible && play();
});

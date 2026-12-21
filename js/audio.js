// 소리: 효과음은 Web Audio로 직접 만들고(파일 없음), 동물 울음은 assets/sounds/ 의 녹음 파일.
// 아기가 놀라지 않게 전체 소리를 낮게 두고, 울음소리는 천천히 커지게(fade-in) 틀어요.

let ctx = null, master = null;
const buffers = new Map();

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = Number(localStorage.getItem('kk.vol') ?? 0.8);
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function setVolume(v) {
  localStorage.setItem('kk.vol', String(v));
  if (master) master.gain.value = v;
}
export function getVolume() { return Number(localStorage.getItem('kk.vol') ?? 0.8); }

export async function load(url) {
  if (buffers.has(url)) return buffers.get(url);
  const p = (async () => {
    unlock();
    const res = await fetch(url);
    if (!res.ok) throw new Error('소리 파일 없음');
    const data = await res.arrayBuffer();
    return await new Promise((ok, no) => ctx.decodeAudioData(data, ok, no));
  })();
  buffers.set(url, p);
  p.catch(() => buffers.delete(url));
  return p;
}

// 녹음 파일 틀기. 끝나면 resolve
export async function play(url, { gain = 0.6, fade = 0.15 } = {}) {
  try {
    const buf = await load(url);
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + fade);
    src.buffer = buf;
    src.connect(g).connect(master);
    src.start();
    return await new Promise((done) => { src.onended = done; });
  } catch { return null; }
}

// 부드러운 효과음들 ───────────
function tone(freq, start, dur, { type = 'sine', gain = 0.12, slide = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

let noiseBuf = null;
function noise(start, dur, { gain = 0.06, freq = 1800 } = {}) {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + start;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + dur * 0.3);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t); s.stop(t + dur + 0.05);
}

export const sfx = {
  // 덤불 바스락
  rustle() { noise(0, 0.35, { gain: 0.05, freq: 2400 }); noise(0.18, 0.3, { gain: 0.04, freq: 1600 }); },
  // 까꿍! 튀어나올 때 (작고 동글동글한 소리)
  pop() { tone(523, 0, 0.18, { gain: 0.1, slide: 1.5 }); tone(784, 0.1, 0.25, { gain: 0.08 }); tone(1047, 0.2, 0.35, { gain: 0.06, type: 'triangle' }); },
  // 비눗방울 퐁
  bubble() { tone(600 + Math.random() * 500, 0, 0.12, { gain: 0.05, slide: 1.8 }); },
  // 나뭇잎 사르르
  leaves() { noise(0, 0.5, { gain: 0.025, freq: 3200 }); },
  // 숨을 때 (어디 있지?)
  hide() { tone(392, 0, 0.2, { gain: 0.05, type: 'triangle' }); tone(330, 0.15, 0.3, { gain: 0.05, type: 'triangle' }); },
};

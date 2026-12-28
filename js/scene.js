// 숲 화면 그리기 (모두 코드로 그림, 그림 파일 없음)
// 하늘·해·구름·언덕·나무·덤불 셋·풀, 그리고 덤불 뒤에서 튀어나오는 아기 동물 사진, 나뭇잎·비눗방울
import { Juice } from './juice.js';
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// 통통 튀는 느낌 (0→1, 살짝 넘쳤다가 돌아옴)
const easeBack = (t) => { const c = 1.9; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const easeIn = (t) => t * t;

// GPT 그림(assets/art/*.png)이 있으면 그걸 쓰고, 없으면 아래 코드 그림으로 그림. 목록은 docs/PROMPTS.md
// 시트(3칸×2줄)는 흰 바탕이어도 가장자리 흰색을 지워서 씀
const ART = {
  'bg-spring': 0, 'bg-summer': 0, 'bg-autumn': 0, 'bg-winter': 0, 'friends-bg': 0,
  bushes: 1, hideouts: 1, 'hideouts-winter': 1,
  leaves: 1, petals: 1, greenleaves: 1, snow: 1,
  bubbles: 1, sparkles: 1, critters: 1, front: 1, 'front-winter': 1,
  frame: 1, nameplate: 1,
};
function loadArt() {
  const art = {};
  for (const [name, clean] of Object.entries(ART)) {
    const im = new Image();
    im.onload = () => { art[name] = clean ? whiteToAlpha(im) : im; };
    // GPT가 올린 PNG를 Claude가 webp로 줄여 둠. 아직 webp가 없으면 PNG 원본
    im.onerror = () => { if (im.src.endsWith('.webp')) im.src = `assets/art/${name}.png`; };
    im.src = `assets/art/${name}.webp`;
  }
  return art;
}
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
// 지금 달로 계절 (3~5 봄, 6~8 여름, 9~11 가을, 12~2 겨울)
export function seasonNow(d = new Date()) { return SEASONS[Math.floor(((d.getMonth() + 10) % 12) / 3)]; }
const FALL = { spring: 'petals', summer: 'greenleaves', autumn: 'leaves', winter: 'snow' };
const FALL_COLORS = {
  spring: ['#ffc4d6', '#ffd9e4', '#ffffff', '#ffb3c8'],
  summer: ['#7cbf4f', '#5aa83e', '#a6d96a', '#ffffff'],
  autumn: ['#e8a33d', '#d9682b', '#f2c84b', '#c94f2c'],
  winter: ['#ffffff', '#eef7ff', '#ffffff', '#dff0ff'],
};
const LOOK = {   // 그림이 없을 때 코드 그림 색
  spring: { tree: ['#4caa5c', '#f4a7c0'], hill: ['#c4e8b0', '#a6da92', '#90cf78'], ground: '#84c868' },
  summer: { tree: ['#3f9a54', '#2f8a45'], hill: ['#b9e3a8', '#9ad38a', '#86c96f'], ground: '#7cc25f' },
  autumn: { tree: ['#e08a2e', '#c9562a'], hill: ['#e8d9a0', '#d9c27a', '#c9b065'], ground: '#b9a95a' },
  winter: { tree: ['#5f8f7a', '#e9f3f7'], hill: ['#f4f8fb', '#e6eff5', '#dde9f1'], ground: '#f2f7fa' },
};
// 흰 바탕으로 온 그림이면 가장자리부터 이어진 흰색을 지움 (투명 PNG면 그대로)
function whiteToAlpha(im) {
  const c = document.createElement('canvas');
  c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  if (a[3] < 250) return im;                       // 이미 투명 배경
  const W = c.width, H = c.height, seen = new Uint8Array(W * H), st = [];
  const white = (i) => a[i * 4] > 238 && a[i * 4 + 1] > 238 && a[i * 4 + 2] > 238;
  for (let xx = 0; xx < W; xx++) st.push(xx, (H - 1) * W + xx);
  for (let yy = 0; yy < H; yy++) st.push(yy * W, yy * W + W - 1);
  while (st.length) {
    const i = st.pop();
    if (seen[i] || !white(i)) continue;
    seen[i] = 1; a[i * 4 + 3] = 0;
    const px = i % W;
    if (px > 0) st.push(i - 1); if (px < W - 1) st.push(i + 1);
    if (i >= W) st.push(i - W); if (i < W * (H - 1)) st.push(i + W);
  }
  x.putImageData(d, 0, 0);
  return c;
}
const cell = (img, n) => { const w = img.width / 3, h = img.height / 2; return [(n % 3) * w, Math.floor(n / 3) * h, w, h]; };

export class Scene {
  constructor(canvas) {
    this.cv = canvas;
    this.cx = canvas.getContext('2d');
    this.t = 0;
    this.art = loadArt();
    this.season = seasonNow();
    this.critters = [];
    this.nextCritter = performance.now() + 3000;
    this.party = null;
    this.bushes = [0.2, 0.5, 0.8].map((x, i) => ({
      x, i, shake: 0, peek: null, eyes: 0, eyesAt: performance.now() + rnd(2000, 5000),
      seed: [...Array(9)].map(() => [rnd(-1, 1), rnd(-1, 1), rnd(0.75, 1.1)]),
      flowers: [...Array(5)].map(() => [rnd(-0.8, 0.8), rnd(-0.5, 0.25), Math.random() < 0.5 ? '#ffffff' : '#ffd1dc']),
    }));
    this.clouds = [...Array(4)].map((_, i) => ({ x: rnd(0, 1), y: rnd(0.06, 0.26), s: rnd(0.7, 1.3), v: rnd(0.004, 0.009) * (i % 2 ? 1 : 0.7) }));
    this.trees = [...Array(7)].map((_, i) => ({ x: (i + 0.5) / 7 + rnd(-0.04, 0.04), s: rnd(0.8, 1.2), c: i % 2 ? '#3f9a54' : '#4caa5c', ph: rnd(0, TAU) }));
    this.grass = [...Array(70)].map(() => ({ x: Math.random(), h: rnd(0.025, 0.06), ph: rnd(0, TAU), c: Math.random() < 0.5 ? '#4aa24a' : '#5cb85a' }));
    this.front = [...Array(9)].map((_, i) => ({ x: (i + rnd(0.1, 0.9)) / 9, cell: Math.floor(Math.random() * 6), s: rnd(0.8, 1.15), flip: Math.random() < 0.5 }));
    this.flowers = [...Array(16)].map(() => ({ x: Math.random(), y: rnd(0.9, 0.99), c: ['#ffffff', '#ffd84d', '#ff9fb5', '#9fd8ff'][Math.floor(Math.random() * 4)], ph: rnd(0, TAU) }));
    this.leaves = [];
    this.bubbles = [];
    this.sparks = [];
    this.juice = new Juice({ ink: '#4a3320' }); // 까꿍 순간 손맛 (js/juice.js). 아기용이라 화면은 흔들지 않음
    this.playing = false; this.lift = 0.7;   // 세로 화면 가운데 덤불을 얼마나 뒤로 올릴지
    this.hiding = 0;          // 0~1: 아이가 얼굴을 가리는 중 (덤불이 살랑, 화면 살짝 어두워짐)
    this.shuffleSpots();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.W = innerWidth; this.H = innerHeight;
    this.cv.width = Math.round(this.W * dpr); this.cv.height = Math.round(this.H * dpr);
    this.cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 가로 화면: 셋이 나란히. 세로 폰: 앞에 둘, 가운데 하나는 뒤로 올려서 더 크게 (아기 손에 누르기 쉽게)
    this.tall = this.H > this.W * 1.2;
    this.bs = this.tall ? Math.min(this.W * 0.17, this.H * 0.105) : Math.min(this.W * 0.125, this.H * 0.23);
    this.groundY = this.H * 0.88;
    this.bushes.forEach((b, i) => { b.x = this.tall ? [0.25, 0.5, 0.75][i] : [0.2, 0.5, 0.8][i]; });
  }

  setSeason(name) { this.season = SEASONS.includes(name) ? name : seasonNow(); this.shuffleSpots(); this.leaves = []; }
  // 숨는 곳 셋을 새로 고름 (덤불·그루터기·버섯·바위…, 겨울엔 눈 덮인 것)
  shuffleSpots() {
    const pool = this.season === 'winter'
      ? [0, 1, 2, 3, 4, 5].map((c) => ['hideouts-winter', c])
      : [0, 1, 2, 3, 4, 5].map((c) => ['bushes', c]).concat([0, 1, 2, 3, 4, 5].map((c) => ['hideouts', c]));
    pool.sort(() => Math.random() - 0.5);
    // 덤불이 하나는 꼭 들어가게 (겨울 빼고)
    if (this.season !== 'winter' && !pool.slice(0, 3).some((p) => p[0] === 'bushes')) pool[1] = pool.find((p) => p[0] === 'bushes');
    this.bushes.forEach((b, i) => { b.spot = pool[i]; b.shake = 0.6; });
  }

  // 세로 화면에서 가운데 덤불은 뒤쪽(위)에 있음. 첫 화면에서는 단추를 가리지 않게 조금만
  bushPos(b) { return { x: b.x * this.W, y: this.groundY - this.bs * (0.15 + (this.tall && b === this.bushes[1] ? this.lift : 0)) }; }
  // 화면 좌표(x)에 가장 가까운 덤불
  nearestBush(x) {
    let best = this.bushes[0], d = Infinity;
    for (const b of this.bushes) { const dd = Math.abs(b.x * this.W - x); if (dd < d) { d = dd; best = b; } }
    return best;
  }
  hitBush(x, y) {
    for (const b of this.bushes) {
      const p = this.bushPos(b);
      if (Math.hypot(x - p.x, (y - p.y) * 1.3) < this.bs * 1.25) return b;
    }
    return null;
  }
  busy() { return !!this.party || this.bushes.some((b) => b.peek); }

  // 친구들이 모두 모였다! (한 바퀴 다 찾으면) — 사진이 하나씩 동그랗게 모임
  startParty(list, onDone) {
    this.party = { list, t0: performance.now(), onDone, dur: 4200 + list.length * 450 };
  }

  // 까꿍! 덤불 뒤에서 동물이 튀어나옴. 끝나면 onDone
  peek(b, animal, img, { stay = 4200, onDone } = {}) {
    b.peek = { animal, img, t0: performance.now(), stay, onDone };
    b.shake = 1;
    const p = this.bushPos(b);
    for (let i = 0; i < 14; i++) this.sparks.push({ x: p.x + rnd(-1, 1) * this.bs, y: p.y - this.bs * rnd(0.6, 1.2), vx: rnd(-1, 1) * 120, vy: rnd(-260, -80), life: 1, c: ['#fff6b0', '#ffffff', '#ffd1dc'][i % 3], cell: Math.floor(Math.random() * 6) });
    this.juice.hit(p.x, p.y - this.bs * 0.9, { c: '#ffd84d', p: 0.5, r: this.bs * 0.75, pow: false, k: 0, word: '까꿍!', wc: '#ff7f50', dy: this.bs * 0.55 });
    this.juice.wave(p.x, p.y - this.bs * 0.9, { r: this.bs * 0.8, n: 3 });
    for (let i = 0; i < 10; i++) this.addLeaf(p.x + rnd(-1, 1) * this.bs, p.y - this.bs, true);
  }
  rustle(b, k = 0.6) { b.shake = Math.max(b.shake, k); }

  addLeaf(x, y, burst = false) {
    if (this.leaves.length > 160) return;
    this.leaves.push({
      x: x ?? rnd(0, this.W), y: y ?? rnd(-60, -10), r: rnd(0, TAU), vr: rnd(-3, 3),
      vx: burst ? rnd(-160, 160) : rnd(-30, 30), vy: burst ? rnd(-260, -120) : rnd(40, 90),
      s: rnd(0.7, 1.3) * Math.max(14, this.bs * 0.12), ph: rnd(0, TAU), cell: Math.floor(Math.random() * 6),
      c: FALL_COLORS[this.season][Math.floor(Math.random() * 4)],
    });
  }
  addBubble(x, y) {
    if (this.bubbles.length > 50) return;
    this.bubbles.push({ x, y, r: rnd(0.7, 1.4) * Math.max(16, this.bs * 0.14), vx: rnd(-25, 25), vy: rnd(-90, -50), ph: rnd(0, TAU), life: 1, cell: Math.floor(Math.random() * 6) });
  }
  popBubbleAt(x, y) {
    for (const b of this.bubbles) if (b.life > 0 && Math.hypot(b.x - x, b.y - y) < b.r * 1.3) { b.life = -0.01; this.burst(b.x, b.y, '#cfefff'); return true; }
    return false;
  }
  burst(x, y, c = '#ffffff') {
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; this.sparks.push({ x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, life: 0.7, c, cell: Math.floor(Math.random() * 6) }); }
  }

  update(dt, now) {
    this.t += dt;
    this.lift += ((this.playing ? 2.75 : 0.7) - this.lift) * Math.min(1, dt * 5);
    // 나비·벌·새가 가끔 하늘을 날아감 (겨울엔 새만)
    if (now > this.nextCritter && this.critters.length < 2) {
      const kinds = this.season === 'winter' ? [2] : [0, 0, 1, 2];
      const kind = kinds[Math.floor(Math.random() * kinds.length)], dir = Math.random() < 0.5 ? 1 : -1;
      this.critters.push({ kind, dir, x: dir > 0 ? -0.08 : 1.08, y: rnd(0.12, kind === 2 ? 0.3 : 0.55), v: kind === 2 ? rnd(0.09, 0.13) : rnd(0.04, 0.07), ph: rnd(0, TAU) });
      this.nextCritter = now + rnd(6000, 14000);
    }
    for (const c of this.critters) c.x += c.v * c.dir * dt;
    this.critters = this.critters.filter((c) => c.x > -0.15 && c.x < 1.15);
    if (this.season === 'winter' && Math.random() < dt * 3) this.addLeaf();       // 겨울엔 눈이 살살
    if (this.party) {
      const k = now - this.party.t0;
      if (Math.random() < dt * 12) { const W = this.W; this.sparks.push({ x: rnd(0, W), y: -10, vx: rnd(-40, 40), vy: rnd(40, 120), life: 2.2, c: ['#ffd84d', '#ff9fb5', '#9fd8ff', '#ffffff'][Math.floor(Math.random() * 4)], cell: Math.floor(Math.random() * 6) }); }
      if (k > this.party.dur) { const f = this.party.onDone; this.party = null; this.shuffleSpots(); f?.(); }
    }
    for (const c of this.clouds) { c.x += c.v * dt; if (c.x > 1.25) c.x = -0.25; }
    for (const b of this.bushes) {
      b.shake = Math.max(0, b.shake - dt * 1.4);
      if (this.hiding > 0.3) b.shake = Math.max(b.shake, 0.15 * this.hiding);
      // 가끔 덤불 속에서 눈이 반짝 (누가 숨어 있나 봐!)
      if (!b.peek && now > b.eyesAt) { b.eyes = 1.6; b.eyesAt = now + rnd(4000, 9000); }
      b.eyes = Math.max(0, b.eyes - dt);
      if (b.peek) {
        const k = now - b.peek.t0;
        if (k > b.peek.stay + 600) { const f = b.peek.onDone; b.peek = null; b.shake = 0.5; f?.(); }
      }
    }
    for (const l of this.leaves) {
      l.vy = Math.min(l.vy + 220 * dt, 80 + 20 * Math.sin(l.ph));
      l.vx += (Math.sin(this.t * 2 + l.ph) * 40 - l.vx) * dt;
      l.x += l.vx * dt; l.y += l.vy * dt; l.r += l.vr * dt;
    }
    this.leaves = this.leaves.filter((l) => l.y < this.H + 40);
    for (const b of this.bubbles) {
      b.x += (b.vx + Math.sin(this.t * 1.7 + b.ph) * 20) * dt; b.y += b.vy * dt;
      if (b.y < -b.r) b.life = -1;
    }
    this.bubbles = this.bubbles.filter((b) => b.life > 0);
    for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += (s.life > 1.3 ? 30 : 300) * dt; s.life -= dt * 1.3; }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    this.juice.update(dt);
  }

  draw(now) {
    const { cx, W, H } = this;
    const bg = this.art['bg-' + this.season];
    if (bg) this.cover(bg); else this.drawCodeBg();
    for (const c of this.critters) this.drawCritter(c);
    // 숨는 곳 (동물은 그 뒤에)
    const [left, mid, right] = this.bushes;
    for (const row of this.tall ? [[mid], [left, right]] : [this.bushes]) {
      for (const b of row) this.drawPeek(b, now);
      for (const b of row) this.drawBush(b, now);
    }
    for (const b of this.bushes) this.drawLabel(b, now);
    this.drawFront(now);
    if (this.party) this.drawParty(now);
    this.juice.fit(W, H); this.juice.draw(cx);
  }

  cover(im) {
    const { cx, W, H } = this;
    const k = Math.max(W / im.width, H / im.height);
    const w = im.width * k, h = im.height * k;
    cx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  }

  drawCodeBg() {
    const { cx, W, H } = this;
    // 하늘
    const sky = cx.createLinearGradient(0, 0, 0, H * 0.75);
    sky.addColorStop(0, '#9fd8ff'); sky.addColorStop(0.65, '#d6f0ff'); sky.addColorStop(1, '#fff4d9');
    cx.fillStyle = sky; cx.fillRect(0, 0, W, H);
    this.drawSun();
    for (const c of this.clouds) this.drawCloud(c.x * W, c.y * H, c.s * Math.min(W, H) * 0.1);
    // 언덕
    const L = LOOK[this.season];
    this.hill(H * 0.62, L.hill[0], 0.9, 0.0);
    this.hill(H * 0.7, L.hill[1], 1.3, 1.7);
    this.trees.forEach((t, i) => this.drawTree(t, L.tree[i % 2]));
    this.hill(H * 0.8, L.hill[2], 0.8, 3.1);
    // 땅
    cx.fillStyle = L.ground; cx.fillRect(0, this.groundY - 4, W, H);
  }

  drawFront() {
    const { cx, W, H } = this;
    const fr = this.art[this.season === 'winter' ? 'front-winter' : 'front'];
    if (fr) {
      // 앞 장식 (풀 덤불·꽃·버섯·돌, 겨울엔 눈 더미)
      for (const f of this.front) {
        const [sx, sy, sw, sh] = cell(fr, f.cell), w = Math.min(W * 0.11, H * 0.2) * f.s, h = w * sh / sw;
        cx.save(); cx.translate(f.x * W, H + h * 0.12); if (f.flip) cx.scale(-1, 1);
        cx.drawImage(fr, sx, sy, sw, sh, -w / 2, -h, w, h); cx.restore();
      }
    } else for (const g of this.grass) {
      if (this.season === 'winter') break;
      const x = g.x * W, h = g.h * H, sway = Math.sin(this.t * 1.6 + g.ph) * h * 0.25;
      cx.strokeStyle = g.c; cx.lineWidth = Math.max(2, H * 0.004); cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(x, H); cx.quadraticCurveTo(x, H - h * 0.6, x + sway, H - h); cx.stroke();
    }
    if (!fr && this.season !== 'winter') for (const f of this.flowers) this.drawFlower(f.x * W, f.y * H, Math.max(5, H * 0.011), f.c, f.ph);
    // 나뭇잎·비눗방울·반짝이
    for (const l of this.leaves) this.drawLeaf(l);
    for (const b of this.bubbles) this.drawBubble(b);
    const sp = this.art.sparkles;
    for (const s of this.sparks) {
      cx.globalAlpha = clamp(s.life, 0, 1);
      const r = Math.max(4, this.bs * 0.05);
      if (sp) { const [sx, sy, sw, sh] = cell(sp, s.cell); cx.drawImage(sp, sx, sy, sw, sh, s.x - r * 1.6, s.y - r * 1.6, r * 3.2, r * 3.2); }
      else { cx.fillStyle = s.c; this.star(s.x, s.y, r); }
    }
    cx.globalAlpha = 1;
  }

  drawSun() {
    const { cx, W, H } = this;
    const x = W * 0.86, y = H * 0.14, r = Math.min(W, H) * 0.07;
    cx.save(); cx.translate(x, y); cx.rotate(this.t * 0.15);
    cx.fillStyle = 'rgba(255, 214, 90, 0.35)';
    for (let i = 0; i < 12; i++) { cx.rotate(TAU / 12); cx.beginPath(); cx.moveTo(r * 1.15, -r * 0.12); cx.lineTo(r * 1.75, 0); cx.lineTo(r * 1.15, r * 0.12); cx.fill(); }
    cx.restore();
    cx.fillStyle = '#ffd54a'; cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.fill();
    cx.fillStyle = '#ffe58a'; cx.beginPath(); cx.arc(x - r * 0.25, y - r * 0.25, r * 0.55, 0, TAU); cx.fill();
  }
  drawCloud(x, y, s) {
    const { cx } = this;
    cx.fillStyle = '#ffffff';
    for (const [dx, dy, r] of [[0, 0, 1], [0.9, 0.15, 0.75], [-0.9, 0.2, 0.7], [0.4, -0.45, 0.7], [-0.4, -0.35, 0.6]]) { cx.beginPath(); cx.arc(x + dx * s, y + dy * s, r * s, 0, TAU); cx.fill(); }
  }
  hill(y, c, amp, ph) {
    const { cx, W, H } = this;
    cx.fillStyle = c; cx.beginPath(); cx.moveTo(0, H);
    for (let i = 0; i <= 24; i++) { const x = (i / 24) * W; cx.lineTo(x, y - Math.sin(i * 0.55 + ph) * H * 0.03 * amp - Math.sin(i * 0.21 + ph * 2) * H * 0.02); }
    cx.lineTo(W, H); cx.fill();
  }
  drawTree(t, color) {
    const { cx, W, H } = this;
    const x = t.x * W, base = H * 0.76, s = t.s * Math.min(W * 0.07, H * 0.12);
    const sway = Math.sin(this.t * 0.9 + t.ph) * s * 0.06;
    cx.fillStyle = '#8a5a35'; cx.fillRect(x - s * 0.12, base - s * 1.6, s * 0.24, s * 1.6);
    cx.fillStyle = color || t.c;
    for (const [dx, dy, r] of [[0, -2.1, 0.85], [-0.55, -1.7, 0.65], [0.55, -1.7, 0.65], [0, -2.7, 0.6]]) { cx.beginPath(); cx.arc(x + dx * s + sway * (-dy / 2), base + dy * s, r * s, 0, TAU); cx.fill(); }
  }
  drawBush(b, now) {
    const { cx } = this;
    const p = this.bushPos(b), s = this.bs;
    const sh = b.shake;
    const wob = Math.sin(now * 0.04) * sh * s * 0.06;
    const sq = 1 + Math.sin(now * 0.03) * sh * 0.04;
    cx.save(); cx.translate(p.x + wob, p.y); cx.scale(1 / sq, sq);
    const sheet = b.spot && this.art[b.spot[0]];
    // 그림자
    cx.fillStyle = 'rgba(40, 90, 40, 0.25)'; cx.beginPath(); cx.ellipse(0, s * (sheet ? 0.17 : 0.15), s * (sheet ? 1.15 : 1.25), s * 0.14, 0, 0, TAU); cx.fill();
    if (sheet) {
      const [sx, sy, sw, sh] = cell(sheet, b.spot[1]);
      const w = s * 2.7, h = w * (sh / sw);
      cx.drawImage(sheet, sx, sy, sw, sh, -w / 2, s * 0.4 - h * 0.95, w, h);
      this.drawEyes(b, s);
      cx.restore();
      return;
    }
    const blobs = [[0, -0.55, 0.62], [-0.62, -0.32, 0.5], [0.62, -0.32, 0.5], [-0.32, -0.75, 0.42], [0.34, -0.78, 0.42], [-1.0, -0.08, 0.34], [1.0, -0.08, 0.34], [0, -0.15, 0.6]];
    const snow = this.season === 'winter', autumn = this.season === 'autumn';
    cx.fillStyle = snow ? '#3d7f5a' : autumn ? '#b8642a' : '#2f8a40';
    for (const [x, y, r] of blobs) { cx.beginPath(); cx.arc(x * s, y * s + s * 0.04, r * s, 0, TAU); cx.fill(); }
    cx.fillStyle = snow ? '#4f9a6e' : autumn ? '#d9822f' : '#45a752';
    for (const [x, y, r] of blobs) { cx.beginPath(); cx.arc(x * s, y * s, r * s * 0.94, 0, TAU); cx.fill(); }
    cx.fillStyle = snow ? '#ffffff' : autumn ? '#f0b04a' : '#62bf62';
    if (snow) {   // 위쪽 잎 뭉치에만 눈 모자
      for (const [x, y, r] of blobs) if (y < -0.3) { cx.beginPath(); cx.ellipse(x * s, y * s - r * s * 0.55, r * s * 0.8, r * s * 0.42, 0, 0, TAU); cx.fill(); }
    } else for (const [x, y, r] of blobs) { cx.beginPath(); cx.arc(x * s - r * s * 0.2, y * s - r * s * 0.25, r * s * 0.5, 0, TAU); cx.fill(); }
    this.drawEyes(b, s);
    if (!snow) for (const [fx, fy, c] of b.flowers) this.drawFlower(fx * s, fy * s - s * 0.2, s * 0.06, c, fx * 3);
    cx.restore();
  }
  // 눈 반짝 (누가 숨었나)
  drawEyes(b, s) {
    const { cx } = this;
    if (b.eyes > 0 && !b.peek) {
      const blink = Math.abs(Math.sin(b.eyes * 5)) > 0.15 ? 1 : 0.15;
      cx.fillStyle = '#1f3d22';
      for (const ex of [-0.14, 0.14]) { cx.beginPath(); cx.ellipse(ex * s, -0.45 * s, s * 0.05, s * 0.065 * blink, 0, 0, TAU); cx.fill(); }
      cx.fillStyle = '#ffffff';
      for (const ex of [-0.14, 0.14]) { cx.beginPath(); cx.arc(ex * s + s * 0.015, -0.47 * s, s * 0.017 * blink, 0, TAU); cx.fill(); }
    }
  }
  // 덤불 뒤에서 올라오는 사진
  drawPeek(b, now) {
    if (!b.peek) return;
    const { cx } = this;
    const pk = b.peek, k = now - pk.t0, p = this.bushPos(b), s = this.bs;
    const r = s * 1.05;
    let up;
    if (k < 550) up = easeBack(k / 550);
    else if (k < pk.stay) up = 1;
    else up = 1 - easeIn(clamp((k - pk.stay) / 600, 0, 1));
    const hiddenY = p.y + s * 0.1;               // 덤불 뒤에 완전히 숨은 자리
    const shownY = p.y - s * 1.0 - r * 0.8;      // 얼굴이 덤불 위로 다 나온 자리
    const y = hiddenY + up * (shownY - hiddenY);
    const bob = Math.sin(k * 0.006) * r * 0.03 * (up > 0.9 ? 1 : 0);
    const tilt = Math.sin(k * 0.004) * 0.05;
    cx.save(); cx.translate(p.x, y + bob); cx.rotate(tilt);
    // 귀여운 액자: 동물 색 테두리 + 크림색 링 (Codex 화환 그림이 있으면 그 위에)
    if (!this.art.frame) {
      cx.fillStyle = 'rgba(0,0,0,0.12)'; cx.beginPath(); cx.arc(r * 0.04, r * 0.06, r * 1.08, 0, TAU); cx.fill();
      cx.fillStyle = pk.animal.color; cx.beginPath(); cx.arc(0, 0, r * 1.08, 0, TAU); cx.fill();
      cx.fillStyle = '#fffaf0'; cx.beginPath(); cx.arc(0, 0, r * 1.0, 0, TAU); cx.fill();
    }
    cx.save(); cx.beginPath(); cx.arc(0, 0, r * 0.92, 0, TAU); cx.clip();
    if (pk.img && pk.img.complete && pk.img.naturalWidth) {
      const iw = pk.img.naturalWidth, ih = pk.img.naturalHeight, m = Math.min(iw, ih);
      cx.drawImage(pk.img, (iw - m) / 2, (ih - m) / 2, m, m, -r * 0.92, -r * 0.92, r * 1.84, r * 1.84);
    } else {
      cx.fillStyle = pk.animal.color; cx.fillRect(-r, -r, r * 2, r * 2);
      cx.fillStyle = '#fff'; cx.font = `900 ${r * 0.5}px Pretendard, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(pk.animal.name.slice(-2), 0, 0);
    }
    cx.restore();
    if (this.art.frame) { const f = r * 0.92 / 0.4; cx.drawImage(this.art.frame, -f / 2, -f / 2, f, f); }
    cx.restore();
    pk.labelY = y - r * 1.08; pk.up = up;
  }
  drawLabel(b, now) {
    const pk = b.peek; if (!pk || pk.up == null) return;
    const { cx } = this;
    const k = now - pk.t0;
    const a = clamp((k - 250) / 300, 0, 1) * clamp(pk.up * 1.5, 0, 1);
    if (a <= 0) return;
    const p = this.bushPos(b), s = this.bs;
    const fs = Math.max(26, s * 0.32);
    cx.save(); cx.globalAlpha = a;
    cx.font = `900 ${fs}px Pretendard, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    const name = pk.animal.name;
    const tw = cx.measureText(name).width;
    const y = Math.max(fs * 1.1, pk.labelY - fs * 0.85);
    const pop = 1 + 0.12 * Math.max(0, 1 - (k - 250) / 300);
    cx.translate(p.x, y); cx.scale(pop, pop);
    const w = tw + fs * 1.1, h = fs * 1.45;
    if (this.art.nameplate) {
      // 나무 이름판 (가운데 빈 자리에 이름)
      const np = this.art.nameplate, pw = Math.max(w * 1.35, fs * 4), ph = pw * np.height / np.width;
      cx.drawImage(np, -pw / 2, -ph / 2, pw, ph);
      cx.fillStyle = '#3a2a1a'; cx.fillText(name, 0, fs * 0.04);
    } else {
      cx.fillStyle = 'rgba(0,0,0,0.15)'; this.round(-w / 2 + 3, -h / 2 + 5, w, h, h / 2); cx.fill();
      cx.fillStyle = '#ffffff'; this.round(-w / 2, -h / 2, w, h, h / 2); cx.fill();
      cx.lineWidth = Math.max(3, fs * 0.1); cx.strokeStyle = pk.animal.color; cx.stroke();
      cx.fillStyle = '#3a2a1a'; cx.fillText(name, 0, fs * 0.04);
    }
    // 울음소리 말풍선 글자
    if (pk.showCry) {
      const cf = fs * 0.62;
      cx.font = `800 ${cf}px Pretendard, sans-serif`;
      cx.fillStyle = '#ffffff'; cx.strokeStyle = '#3a2a1a'; cx.lineWidth = cf * 0.18; cx.lineJoin = 'round';
      const wig = Math.sin(now * 0.012) * cf * 0.06;
      cx.strokeText(pk.animal.cry + '!', 0, -h * 0.95 + wig);
      cx.fillText(pk.animal.cry + '!', 0, -h * 0.95 + wig);
    }
    cx.restore();
  }
  round(x, y, w, h, r) {
    const cx = this.cx; cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath();
  }
  drawFlower(x, y, r, c, ph) {
    const { cx } = this;
    const s = 1 + Math.sin(this.t * 2 + ph) * 0.06;
    cx.fillStyle = c;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + ph; cx.beginPath(); cx.arc(x + Math.cos(a) * r * s, y + Math.sin(a) * r * s, r * 0.7, 0, TAU); cx.fill(); }
    cx.fillStyle = '#ffb02e'; cx.beginPath(); cx.arc(x, y, r * 0.55, 0, TAU); cx.fill();
  }
  drawLeaf(l) {
    const { cx } = this;
    cx.save(); cx.translate(l.x, l.y); cx.rotate(l.r); cx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(this.t * 3 + l.ph)));
    const lv = this.art[FALL[this.season]];
    if (lv) {
      const [sx, sy, sw, sh] = cell(lv, l.cell);
      cx.drawImage(lv, sx, sy, sw, sh, -l.s * 1.6, -l.s * 1.6, l.s * 3.2, l.s * 3.2);
      cx.restore(); return;
    }
    if (this.season === 'winter') { cx.fillStyle = l.c; cx.beginPath(); cx.arc(0, 0, l.s * 0.45, 0, TAU); cx.fill(); cx.restore(); return; }
    cx.fillStyle = l.c; cx.beginPath(); cx.moveTo(-l.s, 0); cx.quadraticCurveTo(0, -l.s * 0.8, l.s, 0); cx.quadraticCurveTo(0, l.s * 0.8, -l.s, 0); cx.fill();
    cx.strokeStyle = 'rgba(0,0,0,0.18)'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(-l.s * 0.9, 0); cx.lineTo(l.s * 0.9, 0); cx.stroke();
    cx.restore();
  }
  drawBubble(b) {
    const { cx } = this;
    const r = b.r * (1 + Math.sin(this.t * 4 + b.ph) * 0.04);
    if (this.art.bubbles) { const [sx, sy, sw, sh] = cell(this.art.bubbles, b.cell); cx.drawImage(this.art.bubbles, sx, sy, sw, sh, b.x - r * 1.25, b.y - r * 1.25, r * 2.5, r * 2.5); return; }
    cx.fillStyle = 'rgba(200, 235, 255, 0.28)'; cx.beginPath(); cx.arc(b.x, b.y, r, 0, TAU); cx.fill();
    cx.strokeStyle = 'rgba(255, 255, 255, 0.9)'; cx.lineWidth = Math.max(2, r * 0.08); cx.stroke();
    cx.strokeStyle = 'rgba(255, 170, 220, 0.6)'; cx.lineWidth = Math.max(1.5, r * 0.05); cx.beginPath(); cx.arc(b.x, b.y, r * 0.88, 0.3, 1.6); cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,0.95)'; cx.beginPath(); cx.ellipse(b.x - r * 0.35, b.y - r * 0.4, r * 0.18, r * 0.11, -0.6, 0, TAU); cx.fill();
  }
  // 나비(0)·벌(1)·새(2), 날갯짓 두 장면
  drawCritter(c) {
    const { cx, W, H } = this;
    const x = c.x * W, y = c.y * H + Math.sin(this.t * 2.2 + c.ph) * H * 0.03, s = Math.min(W, H) * (c.kind === 2 ? 0.06 : 0.045);
    const up = Math.sin(this.t * (c.kind === 2 ? 9 : 14) + c.ph) > 0;
    const im = this.art.critters;
    cx.save(); cx.translate(x, y); if (c.dir < 0) cx.scale(-1, 1);
    if (im) {
      const [sx, sy, sw, sh] = cell(im, c.kind * 2 + (up ? 0 : 1));
      cx.drawImage(im, sx, sy, sw, sh, -s, -s, s * 2, s * 2);
    } else {
      const col = ['#ffb43c', '#ffd84d', '#6d8fd6'][c.kind], k = up ? 1 : 0.35;
      cx.fillStyle = col;
      for (const d of [-1, 1]) { cx.beginPath(); cx.ellipse(d * s * 0.05, -s * 0.35 * k, s * 0.3, s * 0.5 * k, d * 0.5, 0, TAU); cx.fill(); }
      cx.fillStyle = c.kind === 1 ? '#3a2a1a' : '#4a3a2a'; cx.beginPath(); cx.ellipse(0, 0, s * 0.35, s * 0.12, 0, 0, TAU); cx.fill();
    }
    cx.restore();
  }
  // 모두 모였다! 장면
  drawParty(now) {
    const { cx, W, H } = this, P = this.party, k = now - P.t0;
    const a = clamp(k / 500, 0, 1) * clamp((P.dur - k) / 500, 0, 1);
    cx.save(); cx.globalAlpha = a;
    const bg = this.art['friends-bg'];
    if (bg) this.cover(bg);
    else {
      cx.fillStyle = '#fff4d9'; cx.fillRect(0, 0, W, H);
      // 깃발 줄
      for (let row = 0; row < 2; row++) {
        const y0 = H * (0.08 + row * 0.07), n = 12;
        cx.strokeStyle = '#8a5a35'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(0, y0); cx.quadraticCurveTo(W / 2, y0 + H * 0.06, W, y0); cx.stroke();
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n, x = t * W, y = y0 + 4 * t * (1 - t) * H * 0.03;
          cx.fillStyle = ['#ff9f43', '#ffd84d', '#7cc25f', '#5cc1f2', '#ff9fb5'][(i + row) % 5];
          cx.beginPath(); cx.moveTo(x - W / n * 0.35, y); cx.lineTo(x + W / n * 0.35, y); cx.lineTo(x, y + H * 0.06); cx.fill();
        }
      }
      cx.fillStyle = '#9ad38a'; cx.fillRect(0, H * 0.8, W, H);
    }
    // 제목
    const tf = Math.min(W * 0.07, H * 0.11), tu = easeBack(clamp(k / 600, 0, 1));
    cx.save(); cx.translate(W / 2, H * 0.27); cx.scale(tu, tu);
    cx.font = `900 ${tf}px Pretendard, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.lineJoin = 'round'; cx.lineWidth = tf * 0.18; cx.strokeStyle = '#ffffff'; cx.fillStyle = '#e8701a';
    cx.strokeText('모두 모였다!', 0, 0); cx.fillText('모두 모였다!', 0, 0); cx.restore();
    // 사진이 하나씩 두 줄로 모임 (윗줄 5, 아랫줄 4)
    const n = P.list.length, top = Math.ceil(n / 2);
    const r = Math.min(W / (top * 2.9), H * 0.1);
    P.list.forEach(({ animal, img }, i) => {
      const t0 = 500 + i * 450, u = clamp((k - t0) / 500, 0, 1);
      if (u <= 0) return;
      const row = i < top ? 0 : 1, cnt = row ? n - top : top, j = row ? i - top : i;
      const x = W / 2 + (j - (cnt - 1) / 2) * r * 2.75, y = H * 0.5 + row * r * 3.1;
      const sc = easeBack(u), bob = Math.sin(k * 0.006 + i) * r * 0.05;
      cx.save(); cx.translate(x, y + bob); cx.scale(sc, sc);
      cx.fillStyle = animal.color; cx.beginPath(); cx.arc(0, 0, r * 1.1, 0, TAU); cx.fill();
      cx.fillStyle = '#fffaf0'; cx.beginPath(); cx.arc(0, 0, r * 1.02, 0, TAU); cx.fill();
      cx.save(); cx.beginPath(); cx.arc(0, 0, r * 0.94, 0, TAU); cx.clip();
      if (img && img.naturalWidth) { const m = Math.min(img.naturalWidth, img.naturalHeight); cx.drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, -r, -r, r * 2, r * 2); }
      cx.restore();
      if (this.art.frame) { const f = r * 0.94 / 0.4; cx.drawImage(this.art.frame, -f / 2, -f / 2, f, f); }
      cx.font = `900 ${r * 0.34}px Pretendard, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.lineWidth = r * 0.1; cx.lineJoin = 'round'; cx.strokeStyle = '#ffffff'; cx.fillStyle = '#3a2a1a';
      cx.strokeText(animal.name, 0, r * 1.38); cx.fillText(animal.name, 0, r * 1.38);
      cx.restore();
    });
    cx.restore();
  }
  star(x, y, r) {
    const { cx } = this;
    cx.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; cx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    cx.fill();
  }
}

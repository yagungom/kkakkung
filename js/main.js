// 까꿍! 숲속 친구 — 0~4세 까꿍 놀이. 점수·규칙 없음, 무엇을 해도 화면이 반응
import { Scene, SEASONS } from './scene.js';
import { PoseCam } from './camera.js';
import { ANIMALS, commonsUrl } from './animals.js';
import * as audio from './audio.js';
import { say, stop as stopVoice } from './voice.js';
import * as fs from './fullscreen.js';
import { wantsPractice, askPractice } from './coach.js';
import { startLearn, KEY as LEARN } from './learn.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#scene');
const scene = new Scene(canvas);
const prefs = {
  easy: localStorage.getItem('kk.easy') !== '0',
  season: localStorage.getItem('kk.season') || 'auto',
};
scene.setSeason(prefs.season);

// 사진 미리 불러오기
const imgs = new Map();
for (const a of ANIMALS) { const im = new Image(); im.decoding = 'async'; im.src = `assets/photos/${a.id}.webp`; imgs.set(a.id, im); }

// 같은 동물이 연달아 나오지 않게: 한 바퀴 다 나올 때까지 섞어서 차례로
let deck = [];
let lastId = '';
function nextAnimal() {
  if (!deck.length) {
    deck = ANIMALS.slice().sort(() => Math.random() - 0.5);
    if (deck[0].id === lastId) deck.push(deck.shift());
  }
  const a = deck.shift(); lastId = a.id; return a;
}

// 한 바퀴(9마리) 다 찾으면 '모두 모였다!' 장면
let found = [];
function celebrate() {
  const list = found.map((a) => ({ animal: a, img: imgs.get(a.id) }));
  found = [];
  audio.sfx.leaves();
  scene.startParty(list, () => { lastPeekAt = performance.now(); say('again', '또 숨어 볼까?'); });
  say('all', '친구들이 모두 모였어! 짝짝짝!');
  list.forEach((_, i) => setTimeout(() => audio.sfx.pop(), 500 + i * 450));
}

let mode = 'title';      // title | cam | touch
let lastPeekAt = 0, lastHintAt = 0, hideSaid = 0;

function setScreen(name) {
  document.body.dataset.screen = name;
  scene.playing = name === 'play';
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== `scr-${name}`;
}

// ───────── 따라 하기 (처음 한 번. 카메라와 손가락은 따로) ─────────
let learn = null, people = 0;
const did = (what) => { if (learn) learn.did[what] = (learn.did[what] || 0) + 1; };
function firstLesson(input) {
  if (!wantsPractice(LEARN, input)) return false;
  document.body.classList.add('learning');
  learn = startLearn({ scene, peek, people: () => people }, { host: document.body, input, mute: () => audio.getVolume() === 0, onDone: endLesson });
  return true;
}
function endLesson() { learn = null; document.body.classList.remove('learning'); lastPeekAt = performance.now(); }

// ───────── 까꿍! ─────────
async function peek(bush) {
  if (scene.busy()) { scene.rustle(bush, 0.4); return; }
  did('peek');
  const a = nextAnimal();
  lastPeekAt = performance.now();
  scene.hiding = 0;
  audio.sfx.rustle();
  setTimeout(() => audio.sfx.pop(), 120);
  scene.peek(bush, a, imgs.get(a.id), { stay: 60000 });
  const pk = bush.peek;
  await wait(350);
  await say(`${a.id}-name`, `까꿍! 나는 ${a.name}${hasBatchim(a.name) ? '이야' : '야'}!`);
  if (bush.peek !== pk) return;
  pk.showCry = true;
  if (a.sound) await audio.play(`assets/sounds/${a.id}.mp3`, { gain: 0.55, fade: 0.25 });
  else await say(`${a.id}-cry`, a.cry + '!');
  if (bush.peek !== pk) return;
  pk.stay = performance.now() - pk.t0 + 1400;      // 다 듣고 조금 있다가 쏙 들어감
  if (!found.some((f) => f.id === a.id)) found.push(a);
  if (found.length >= ANIMALS.length) pk.onDone = () => celebrate();
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function hasBatchim(w) { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0; }

// ───────── 카메라 모드 ─────────
let cam = null;
let tLeaf = 0, tLeafSnd = 0, tBubble = 0;
const camStatus = $('#cam-status');
async function startCam() {
  mode = 'cam';
  setScreen('play');
  document.body.classList.add('with-cam');
  camStatus.textContent = '카메라 켜는 중…';
  cam = new PoseCam($('#cam'), {
    status: (t) => { camStatus.textContent = t; },
    people: (n) => { people = n; $('#cam-wrap').classList.toggle('seen', n > 0); },
    hide: () => {
      if (scene.busy()) return;
      did('hide'); scene.hiding = 1; audio.sfx.hide();
      for (const b of scene.bushes) scene.rustle(b, 0.3);
      const now = performance.now();
      if (now - hideSaid > 6000 && !learn) { hideSaid = now; say(Math.random() < 0.5 ? 'hide' : 'hide2', Math.random() < 0.5 ? '어디 있지?' : '누가 숨었을까?'); }
    },
    unhide: () => { scene.hiding = 0; },
    peek: (x) => { scene.hiding = 0; if (!scene.busy()) peek(scene.nearestBush(x * scene.W)); },
    wave: (x, y) => {
      did('wave');
      const now = performance.now();
      if (now - tLeaf > 90) { tLeaf = now; for (let i = 0; i < 3; i++) scene.addLeaf(x * scene.W + (Math.random() - 0.5) * 200, -20); }
      if (now - tLeafSnd > 700) { tLeafSnd = now; audio.sfx.leaves(); }
      lastPeekAt = Math.max(lastPeekAt, now - 6000);   // 움직이는 중이면 안내는 잠깐 쉼
    },
    reach: (x, y) => {
      const now = performance.now();
      if (now - tBubble > 220) { tBubble = now; scene.addBubble(x * scene.W, y * scene.H); audio.sfx.bubble(); }
    },
  }, { easy: prefs.easy });
  try {
    await cam.start();
    lastPeekAt = performance.now();
    if (!firstLesson('camera')) say('start-cam', '얼굴을 손으로 가렸다가, 짠! 하고 열어 봐!');
  } catch (e) {
    cam?.stop(); cam = null;
    document.body.classList.remove('with-cam');
    camStatus.textContent = '';
    const msg = e?.name === 'NotAllowedError' ? '카메라를 쓸 수 없게 되어 있어요. 주소창 옆 자물쇠에서 카메라를 허용해 주세요.' : '카메라를 찾지 못했어요.';
    toast(msg + ' 손가락으로 놀기로 바꿀게요.');
    startTouch(true);
  }
}

// ───────── 손가락(폰) 모드 ─────────
function startTouch(fromCam = false) {
  mode = 'touch';
  setScreen('play');
  lastPeekAt = performance.now();
  if (!firstLesson('touch') && !fromCam) say('start-touch', '덤불을 톡 눌러 봐!');
}
let dragging = false, lastDrag = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (mode === 'title') return;
  audio.unlock();
  dragging = true;
  const b = scene.hitBush(e.clientX, e.clientY);
  if (b) { peek(b); return; }
  did('bubble');
  if (scene.popBubbleAt(e.clientX, e.clientY)) { audio.sfx.bubble(); return; }
  for (let i = 0; i < 3; i++) scene.addBubble(e.clientX + (Math.random() - 0.5) * 40, e.clientY + (Math.random() - 0.5) * 40);
  audio.sfx.bubble();
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging || mode === 'title') return;
  const now = performance.now();
  if (now - lastDrag > 60) { lastDrag = now; did('rub'); scene.addLeaf(e.clientX, e.clientY - 30, true); }
  scene.popBubbleAt(e.clientX, e.clientY) && audio.sfx.bubble();
});
addEventListener('pointerup', () => { dragging = false; });

// ───────── 그리기 ─────────
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  scene.update(dt, now);
  scene.draw(now);
  if (learn) { learn.update(dt); lastPeekAt = now; }
  // 한참 아무 일 없으면 살짝 안내 (너무 자주 말하지 않게)
  if (mode !== 'title' && !scene.busy() && now - lastPeekAt > 14000 && now - lastHintAt > 30000) {
    lastHintAt = now;
    if (mode === 'cam') say('start-cam', '얼굴을 손으로 가렸다가, 짠! 하고 열어 봐!');
    else say('start-touch', '덤불을 톡 눌러 봐!');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ───────── 버튼 ─────────
function backToTitle() {
  if (learn) { learn.close(); endLesson(); }
  cam?.stop(); cam = null;
  stopVoice();
  document.body.classList.remove('with-cam');
  mode = 'title';
  setScreen('title');
}
$('#btn-cam').addEventListener('click', () => { audio.unlock(); startCam(); });
$('#btn-touch').addEventListener('click', () => { audio.unlock(); startTouch(); });
$('#btn-back').addEventListener('click', backToTitle);
$('#btn-credits').addEventListener('click', () => setScreen('credits'));
$('#btn-credits-close').addEventListener('click', () => setScreen('title'));
$('#btn-settings').addEventListener('click', () => setScreen('settings'));
$('#btn-practice').addEventListener('click', () => { askPractice(); setScreen('title'); toast('카메라나 손가락을 고르면 따라 하기부터 시작해요.'); });
$('#btn-settings-close').addEventListener('click', () => setScreen('title'));

const easyBox = $('#opt-easy');
easyBox.checked = prefs.easy;
easyBox.addEventListener('change', () => { prefs.easy = easyBox.checked; localStorage.setItem('kk.easy', prefs.easy ? '1' : '0'); });
const seasonSel = $('#opt-season');
seasonSel.value = SEASONS.includes(prefs.season) ? prefs.season : 'auto';
seasonSel.addEventListener('change', () => { prefs.season = seasonSel.value; localStorage.setItem('kk.season', prefs.season); scene.setSeason(prefs.season); });
const vol = $('#opt-vol');
vol.value = String(Math.round(audio.getVolume() * 100));
vol.addEventListener('input', () => { audio.unlock(); audio.setVolume(Number(vol.value) / 100); });
vol.addEventListener('change', () => audio.sfx.pop());

// 전체화면
for (const b of document.querySelectorAll('[data-fs]')) {
  if (!fs.supported() || fs.isStandalone()) { b.hidden = true; continue; }
  b.addEventListener('click', () => fs.toggle());
}

// 출처 목록 (사용자 입력 없음, 그래도 textContent 로만)
const list = $('#credit-list');
for (const a of ANIMALS) {
  const li = document.createElement('li');
  const h = document.createElement('strong'); h.textContent = a.name; li.append(h);
  for (const [label, item] of [['사진', a.photo], ['소리', a.sound]]) {
    if (!item) continue;
    const row = document.createElement('div');
    const link = document.createElement('a');
    link.href = commonsUrl(item.file); link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.textContent = `${label}: ${item.author}`;
    row.append(link, document.createTextNode(` · ${item.license}`));
    li.append(row);
  }
  list.append(li);
}

let toastTimer = 0;
function toast(t) {
  const el = $('#toast'); el.textContent = t; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 5000);
}

// 폰이면 손가락 모드를 먼저 권함 (버튼 순서만 바꿈)
if (matchMedia('(pointer: coarse)').matches && innerWidth < 900) document.body.classList.add('phone');
setScreen('title');
if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { kkScene: scene, kkLearn: () => learn, kkParty: () => { found = ANIMALS.slice(); celebrate(); } });

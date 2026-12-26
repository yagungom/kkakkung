// 카메라로 몸 인식 → 까꿍 동작 알아보기
// 개인정보: 카메라 영상은 이 기기의 메모리 안에서만 처리되고, 저장·전송되지 않습니다.
//
// 알아보는 동작 (사람이 둘 이상이면 아무나 해도 됨 — 아기를 안고 있어서 겹쳐도 OK)
//  hide  : 두 손으로 얼굴을 가림 (손목이 코 가까이)            → 덤불이 살랑, "어디 있지?"
//  peek  : 가렸던 손을 짠! 하고 엶                               → 까꿍!
//  쉬운 모드: 손을 머리 위로 올렸다 내리기만 해도 까꿍으로 쳐 줌
//  wave  : 팔을 흔듦 (손이 빠르게 움직임)                        → 나뭇잎 우수수
//  reach : 팔을 옆·앞으로 쭉 뻗음                                → 비눗방울 퐁퐁
import { Cutout } from './cutout.js';

const abs = (p) => new URL(p, document.baseURI).href;
const CFG = {
  bundleUrl: abs('vendor/mediapipe/vision_bundle.mjs'),
  wasmBase: abs('vendor/mediapipe/wasm'),
  model: abs('models/pose_landmarker_lite.task'),
  maxPeople: 2,
};
const FW = 480, FH = 270;

export const RULES = {
  HIDE_NEAR: 0.75,     // 손목~코 거리가 어깨 폭의 이만큼보다 가까우면 '가림'
  HIDE_MS: 350,        // 이만큼 가리고 있어야 숨은 걸로 침
  OPEN_FAR: 1.1,       // 손목이 코에서 어깨 폭의 이만큼보다 멀어지면 '짠'
  PEEK_WINDOW: 8000,   // 숨고 나서 이 안에 열면 까꿍
  RAISE_MS: 250,       // 쉬운 모드: 손을 머리 위로 이만큼 올리고 있다가 내리면 까꿍
  WAVE_SPEED: 2.6,     // 손 빠르기 (어깨 폭/초) 이보다 빠르면 흔들기
  REACH: 1.35,         // 손목이 어깨에서 어깨 폭의 이만큼 멀면 뻗기
};

export class PoseCam {
  // on: { hide(), unhide(), peek(x), wave(x, y), reach(x, y), status(text), people(n), view(cutout) }
  constructor(video, on, { easy = true } = {}) {
    this.video = video; this.on = on; this.easy = easy;
    this.cutout = new Cutout();   // 방을 지우고 오려 낸 사람 (작은 창에 보여 줌)
    this.state = { hideSince: 0, hidden: 0, raiseSince: 0, raised: false, last: null, lastT: 0, lostAt: 0 };
    this.running = false; this.busy = false; this.fid = 0;
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no-camera'), { name: 'NotSupportedError' });
    this.on.status?.('카메라 켜는 중…');
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 }, facingMode: 'user' }, audio: false,
    });
    this.video.srcObject = this.stream;
    await this.video.play();
    await this.initEngine();
    this.running = true;
    this.on.status?.('');
    this.loop();
  }

  stop() {
    this.running = false; this.busy = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.worker?.terminate(); this.worker = null; this.engine = null;
  }

  initEngine() {
    const viaPage = async () => {
      const { createEngine } = await import('./pose-engine.js');
      this.engine = await createEngine(CFG, (m) => this.on.status?.(m));
    };
    if (typeof Worker === 'undefined' || typeof createImageBitmap !== 'function') return viaPage();
    return new Promise((resolve, reject) => {
      // 보통(classic) 워커: MediaPipe 가 안에서 importScripts 를 써서 module 워커에서는 안 돌아요
      const w = new Worker(new URL('./pose-worker.js', import.meta.url));
      const fail = () => { clearTimeout(timer); w.terminate(); viaPage().then(resolve, reject); };
      const timer = setTimeout(fail, 60000);
      w.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'progress') this.on.status?.('카메라 친구 준비 중… (처음 한 번만 조금 걸려요)');
        else if (m.type === 'ready') { clearTimeout(timer); this.worker = w; w.onmessage = (ev) => this.result(ev.data); resolve(); }
        else if (m.type === 'error') fail();
      };
      w.onerror = (ev) => { ev.preventDefault?.(); fail(); };
      w.postMessage({ type: 'init', cfg: CFG });
    });
  }

  loop() {
    if (!this.running) return;
    const v = this.video;
    const next = () => this.loop();
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => { this.tick(); next(); });
    else requestAnimationFrame(() => { this.tick(); next(); });
  }

  // 영상을 16:9 가운데로 잘라 좌우 반전(거울처럼)해서 인식에 보냄
  tick() {
    const v = this.video;
    if (!v.videoWidth) return;
    if (this.busy && performance.now() - this.busySince < (this.worker ? 4000 : 1500)) return;
    const tr = FW / FH, vr = v.videoWidth / v.videoHeight;
    let sx = 0, sy = 0, sw = v.videoWidth, sh = v.videoHeight;
    if (vr > tr) { sw = sh * tr; sx = (v.videoWidth - sw) / 2; } else { sh = sw / tr; sy = (v.videoHeight - sh) / 2; }
    const frame = this.cutout.hold(FW, FH, (c) => { c.save(); c.translate(FW, 0); c.scale(-1, 1); c.drawImage(v, sx, sy, sw, sh, 0, 0, FW, FH); c.restore(); });
    this.busy = true; this.busySince = performance.now();
    const id = ++this.fid;
    if (this.worker) {
      createImageBitmap(frame).then((bitmap) => this.worker.postMessage({ type: 'frame', id, bitmap }, [bitmap])).catch(() => { this.busy = false; });
    } else if (this.engine) {
      let r = { people: [], mask: null };
      try { r = this.engine.detect(frame); } catch { /* noop */ }
      this.busy = false;
      this.show(r.mask); this.handle(r.people);
    } else this.busy = false;
  }

  // 기다리다 다시 보낸 뒤 늦게 온 결과면 지금 잡아 둔 장면과 짝이 안 맞음 → 오리기에는 안 씀
  result({ id, people, mask }) {
    if (id === this.fid) { this.busy = false; this.show(mask); } else mask?.close();
    this.handle(people);
  }

  show(mask) { this.cutout.apply(mask); this.on.view?.(this.cutout); }

  // 사람마다 동작을 보고, 한 명이라도 하면 인정
  handle(people) {
    const now = performance.now();
    const st = this.state;
    this.on.people?.(people.length);
    const dt = Math.max(0.016, (now - st.lastT) / 1000); st.lastT = now;
    const A = FH / FW;   // y를 x와 같은 단위로
    let anyCover = false, anyOpen = false, anyRaise = false, center = 0.5;
    const hands = [];
    for (const lm of people) {
      const P = (i) => ({ x: lm[i * 3], y: lm[i * 3 + 1] * A, v: lm[i * 3 + 2] });
      const ls = P(11), rs = P(12), nose = P(0), lw = P(15), rw = P(16);
      if (ls.v < 0.3 && rs.v < 0.3) continue;
      const sw = Math.max(0.04, Math.hypot(ls.x - rs.x, ls.y - rs.y));
      const scy = (ls.y + rs.y) / 2;
      center = (ls.x + rs.x) / 2;
      const dl = Math.hypot(lw.x - nose.x, lw.y - nose.y) / sw;
      const dr = Math.hypot(rw.x - nose.x, rw.y - nose.y) / sw;
      const wl = lw.v > 0.25, wr = rw.v > 0.25;
      // 두 손이 다 얼굴 가까이 = 가림 (한 손만 보이면 그 손이 얼굴 위에 있어도 인정)
      if ((wl && wr && dl < RULES.HIDE_NEAR && dr < RULES.HIDE_NEAR) || ((wl !== wr) && Math.min(wl ? dl : 9, wr ? dr : 9) < RULES.HIDE_NEAR * 0.7)) anyCover = true;
      if ((!wl || dl > RULES.OPEN_FAR) && (!wr || dr > RULES.OPEN_FAR)) anyOpen = true;
      // 쉬운 모드: 손이 머리(코) 위로
      if ((wl && lw.y < nose.y - sw * 0.2) || (wr && rw.y < nose.y - sw * 0.2)) anyRaise = true;
      for (const [w, s] of [[lw, ls], [rw, rs]]) {
        if (w.v < 0.35) continue;
        hands.push({ x: w.x, y: w.y / A, far: Math.hypot(w.x - s.x, w.y - s.y) / sw, sw, low: w.y > scy + sw * 1.2 });
      }
    }

    // 까꿍: 가림 → 짠
    if (anyCover) {
      if (!st.hideSince) st.hideSince = now;
      if (!st.hidden && now - st.hideSince > RULES.HIDE_MS) { st.hidden = now; this.on.hide?.(); }
    } else {
      st.hideSince = 0;
      if (st.hidden) {
        if (anyOpen && now - st.hidden < RULES.PEEK_WINDOW) { st.hidden = 0; st.raised = false; this.on.peek?.(center); }
        else if (now - st.hidden > RULES.PEEK_WINDOW) { st.hidden = 0; this.on.unhide?.(); }
      }
    }
    // 쉬운 모드: 손 올렸다 내리기
    if (this.easy && !st.hidden) {
      if (anyRaise) { if (!st.raiseSince) st.raiseSince = now; if (now - st.raiseSince > RULES.RAISE_MS) st.raised = true; }
      else { st.raiseSince = 0; if (st.raised) { st.raised = false; this.on.peek?.(center); } }
    }

    // 흔들기·뻗기: 손 하나하나 따라가기 (가장 가까운 손끼리 짝지음)
    const prev = st.last || [];
    for (const h of hands) {
      let best = null, bd = Infinity;
      for (const p of prev) { const d = Math.hypot(p.x - h.x, p.y - h.y); if (d < bd) { bd = d; best = p; } }
      if (best && bd < 0.3) {
        const speed = bd / h.sw / dt;
        if (speed > RULES.WAVE_SPEED && !h.low) this.on.wave?.(h.x, h.y, speed);
      }
      if (h.far > RULES.REACH && !h.low) this.on.reach?.(h.x, h.y);
    }
    st.last = hands;
  }
}

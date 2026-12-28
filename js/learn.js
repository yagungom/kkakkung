// 따라 하기 (처음 한 번): 얼굴 가리기 → 짠! 열기 → 팔 흔들기 / 폰은 덤불 누르기 → 빈 곳 누르기 → 문지르기.  틀은 js/coach.js
//  놀이는 그대로 돌아가고, 무엇을 해 봤는지(did)만 main.js 가 알려 줌
import { Coach, at } from './coach.js';

export const KEY = 'kk-forest.learned';
const shirt = '#ff9f43';

export function startLearn(G, opts) {
  const touch = opts.input === 'touch', { scene } = G, mid = () => scene.bushes[1];
  let from = {};
  const fresh = (what) => () => { from[what] = coach.did[what] || 0; }, more = (what, n = 1) => () => (coach.did[what] || 0) - (from[what] || 0) >= n;
  // 동물이 나와서 이름과 울음소리를 다 들려줄 때까지 기다림
  const listen = { own: true, hold: () => scene.busy(), holdMax: 14 };
  const cover = (k) => ({ shirt, L: [-58 + k * 40, 74 - k * 130], R: [58 - k * 40, 74 - k * 130], palm: 1 + k * 0.75 });
  const steps = touch ? [
    { ...listen, id: 'bush', say: '덤불을 톡 눌러요!', enter: fresh('peek'), done: more('peek'), help: () => G.peek(mid()),
      finger: () => { const p = scene.bushPos(mid()); return { x: p.x / scene.W, y: (p.y - scene.bs * 0.45) / scene.H }; } },
    { id: 'bubble', say: '하늘을 톡 눌러요!', enter: fresh('bubble'), done: more('bubble'), finger: () => ({ x: 0.5, y: 0.36 }) },
    { id: 'rub', say: '손가락으로 쓱쓱 문질러요!', enter: fresh('rub'), done: more('rub', 8), loop: 1.8, finger: () => ({ x: 0.32, y: 0.34, x2: 0.68, y2: 0.34 }) },
  ] : [
    { id: 'hide', quick: true, say: '두 손으로 얼굴을 가려요!', side: 'R', enter: fresh('hide'), done: () => more('hide')() || more('peek')(), loop: 2.6,
      kid: (q) => ({ ...cover(at(q, 0.3, 0, 0.9, 1, 2.3, 1, 2.6, 0)), face: 'smile' }) },
    { ...listen, id: 'open', say: '짠! 하고 손을 열어요!', side: 'R', done: more('peek'), help: () => G.peek(mid()), loop: 2.2,
      kid: (q) => { const k = at(q, 0, 1, 0.6, 1, 0.9, 0, 2, 0, 2.2, 1); return { shirt, L: [-90 + k * 72, 0 - k * 56], R: [90 - k * 72, 0 - k * 56], palm: 1 + k * 0.75, face: k < 0.5 ? 'open' : 'smile' }; } },
    { id: 'wave', say: '팔을 흔들흔들 흔들어요!', side: 'R', enter: fresh('wave'), done: more('wave', 6), loop: 6.28 / 7,
      kid: (q) => { const s = Math.sin(q * 7); return { shirt, L: [-74 + s * 14, -56 - s * 14], R: [74 + s * 14, -56 + s * 14], tilt: s * 0.06, face: 'open' }; } },
  ];
  const coach = new Coach({ ...opts, key: KEY, here: () => touch || G.people() > 0, steps });
  coach.did = {};
  return coach;
}

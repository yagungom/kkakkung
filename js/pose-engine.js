// 몸 인식 엔진 (MediaPipe Pose Landmarker lite) — 워커와 화면 쪽에서 같이 씀
// 엔진·모델은 이 사이트에 같이 들어 있어 외부 서버를 부르지 않습니다.
// 개인정보: 카메라 영상은 이 기기 안에서만 처리되고 저장·전송되지 않습니다.
import { mergeMasks } from './cutout.js';

export async function createEngine(cfg, progress) {
  progress?.('손 인식 준비 중… (처음 한 번만 조금 걸려요)');
  const mod = await import(cfg.bundleUrl);
  const fileset = await mod.FilesetResolver.forVisionTasks(cfg.wasmBase);
  const make = (delegate) => mod.PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: cfg.model, delegate },
    runningMode: 'VIDEO', numPoses: cfg.maxPeople || 3, outputSegmentationMasks: true,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  let poser, delegate = 'GPU';
  try { poser = await make('GPU'); } catch (e) { delegate = 'CPU'; poser = await make('CPU'); }
  let lastTs = -1;
  return {
    delegate,
    // people: 사람마다 관절 33개 × (x, y, 보이는 정도), 0~1 화면 비율. mask: 사람들 모양을 합친 그림(ImageData) 또는 null
    detect(src) {
      let ts = performance.now(); if (ts <= lastTs) ts = lastTs + 1; lastTs = ts;
      const r = poser.detectForVideo(src, ts);
      const people = (r.landmarks || []).map((lm) => {
        const a = new Float32Array(99);
        for (let i = 0; i < 33; i++) { a[i * 3] = lm[i].x; a[i * 3 + 1] = lm[i].y; a[i * 3 + 2] = lm[i].visibility ?? 1; }
        return a;
      });
      return { people, mask: mergeMasks(null, r.segmentationMasks, src.width, src.height) };
    },
  };
}

// 손 모양 인식 (MediaPipe Hand Landmarker) — 주먹 쥐기 판정용. 손 근처만 잘라 낸 작은 그림에서 찾음
export async function createHandEngine(cfg) {
  const mod = await import(cfg.bundleUrl);
  const fileset = await mod.FilesetResolver.forVisionTasks(cfg.wasmBase);
  const make = (delegate) => mod.HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: cfg.handModel, delegate },
    runningMode: 'VIDEO', numHands: 1,
    minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  let hander;
  try { hander = await make('GPU'); } catch (e) { hander = await make('CPU'); }
  let lastTs = -1;
  return {
    // 반환: { fist, open, curl } 또는 null(손을 못 찾음)
    detect(src) {
      let ts = performance.now(); if (ts <= lastTs) ts = lastTs + 1; lastTs = ts;
      const r = hander.detectForVideo(src, ts);
      const lm = r.landmarks?.[0];
      return lm ? handShape(lm) : null;
    },
  };
}

// 손가락 4개(검지~새끼)가 접혔는지: 손끝이 손바닥 가운데에 가까우면 접힘
export function handShape(lm) {
  const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
  const palm = d(0, 9) || 1e-6;                    // 손목~가운뎃손가락 뿌리 = 손바닥 크기
  let folded = 0, curl = 0;
  for (const [tip, mcp] of [[8, 5], [12, 9], [16, 13], [20, 17]]) {
    const r = d(tip, 0) / (d(mcp, 0) || 1e-6);    // 펴면 약 1.8~2.1, 주먹이면 1.1 아래
    curl += r;
    if (r < 1.3) folded++;
  }
  curl /= 4;
  return { fist: folded >= 3 && curl < 1.35, open: folded === 0 && curl > 1.6, curl: +curl.toFixed(2), palm };
}

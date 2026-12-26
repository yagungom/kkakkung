// 별도 처리(Web Worker): 몸 인식을 여기서 돌려 화면이 끊기지 않게
let engine = null;
self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      const { createEngine } = await import('./pose-engine.js');
      engine = await createEngine(m.cfg, (msg) => self.postMessage({ type: 'progress', msg }));
      self.postMessage({ type: 'ready', delegate: engine.delegate });
    } catch (err) {
      self.postMessage({ type: 'error', message: String(err?.message || err) });
    }
  } else if (m.type === 'frame' && engine) {
    let people = [], mask = null;
    try {
      const r = engine.detect(m.bitmap);
      people = r.people;
      if (r.mask) mask = await createImageBitmap(r.mask);
    } catch { /* 한 프레임 실패는 넘어감 */ }
    try { m.bitmap.close(); } catch { /* noop */ }
    self.postMessage({ type: 'result', id: m.id, people, mask }, [...people.map((a) => a.buffer), ...(mask ? [mask] : [])]);
  }
};

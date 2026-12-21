// 목소리: assets/voice/<id>.mp3 가 있으면 그 녹음(MeloTTS 한국어)을, 없으면 기기 음성(Web Speech)으로 읽어요.
// 녹음 목록은 assets/voice/index.json { "files": ["cat-name", ...] }
import { play } from './audio.js';

let have = new Set();
let ready = fetch('assets/voice/index.json').then((r) => (r.ok ? r.json() : { files: [] }))
  .then((j) => { have = new Set(j.files || []); }).catch(() => {});

let koVoice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices().filter((v) => /^ko/i.test(v.lang));
  koVoice = vs.find((v) => /female|여|yuna|sun-hi|heami/i.test(v.name)) || vs[0] || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }

function speakTTS(text) {
  return new Promise((done) => {
    if (!('speechSynthesis' in window)) return done();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR'; if (koVoice) u.voice = koVoice;
    u.rate = 0.9; u.pitch = 1.15; u.volume = 0.9;
    const t = setTimeout(done, 1200 + text.length * 160);   // onend 가 안 오는 기기 대비
    u.onend = u.onerror = () => { clearTimeout(t); done(); };
    speechSynthesis.speak(u);
  });
}

// id: 녹음 파일 이름, text: 없을 때 읽을 글
export async function say(id, text) {
  await ready;
  if (have.has(id)) {
    const r = await play(`assets/voice/${id}.mp3`, { gain: 0.9, fade: 0.02 });
    if (r !== null) return;
  }
  return speakTTS(text);
}

export function stop() { try { speechSynthesis.cancel(); } catch { /* noop */ } }

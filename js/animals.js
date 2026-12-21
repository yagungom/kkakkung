// 아기 동물 목록. 사진·소리는 모두 위키미디어 공용(Wikimedia Commons)에서 무료 사용이 허락된 것.
// 출처·저작자·라이선스는 화면의 '사진·소리 출처'에 그대로 보여 줘요 (CC BY / CC BY-SA 는 출처 표시가 조건).
//  photo: assets/photos/<id>.webp (정사각형, 동물 얼굴이 가운데)
//  sound: assets/sounds/<id>.mp3 (없으면 목소리로 울음 흉내만)
//  cry:   목소리로 흉내 내는 울음소리
export const ANIMALS = [
  {
    id: 'cat', name: '아기 고양이', cry: '야옹 야옹', color: '#f2a65a',
    photo: { file: 'A kitten in the hand (Flickr).jpg', author: 'Leo Rodman', license: 'CC0' },
    sound: { file: 'Maullido de gata hembra joven.ogg', author: 'George Miquilena', license: 'CC0' },
  },
  {
    id: 'dog', name: '강아지', cry: '낑낑 멍멍', color: '#c98b4f',
    photo: { file: 'Cute puppy dog.jpg', author: 'Sowmiyachandru', license: 'CC BY-SA 4.0' },
    sound: { file: 'Puppy at a night.ogg', author: 'Knites', license: 'CC0' },
  },
  {
    id: 'chick', name: '병아리', cry: '삐약 삐약', color: '#f5c518',
    photo: { file: 'Yellow Chick.jpg', author: 'Petr Kratochvil', license: 'CC0' },
    sound: { file: 'মুরগির বাচ্চার ডাক.oga', author: 'Md. Tahmid Hossain', license: 'CC0' },
  },
  {
    id: 'duck', name: '아기 오리', cry: '꽥꽥', color: '#e0b84a',
    photo: { file: '20250718 mallard duckling wethersfield cove PD200055.jpg', author: 'Paul Danese', license: 'CC BY-SA 4.0' },
    sound: { file: 'Domestic duck sound 01.wav', author: 'Ganesh Mohan T', license: 'CC BY-SA 4.0' },
  },
  {
    id: 'lamb', name: '아기 양', cry: '매애애', color: '#e8e2d4',
    photo: { file: 'Lamb Balkhausen Germany 1.jpg', author: 'Alexander Klink', license: 'CC BY 4.0' },
    sound: { file: 'Mudchute sheep 1.ogg', author: 'Secretlondon', license: 'CC BY-SA 3.0' },
  },
  {
    id: 'calf', name: '송아지', cry: '음매애', color: '#d9b27c',
    photo: { file: 'Sand colored calf standing in the countryside of Don Det Laos - front view.jpg', author: 'Basile Morin', license: 'CC BY-SA 4.0' },
    sound: { file: 'Mudchute cow 1.ogg', author: 'Secretlondon', license: 'CC BY-SA 3.0' },
  },
  {
    id: 'pig', name: '아기 돼지', cry: '꿀꿀', color: '#f0a3a3',
    photo: { file: 'Standing piglet at golden hour in Don Det Laos.jpg', author: 'Basile Morin', license: 'CC BY-SA 4.0' },
    sound: { file: 'Mudchute pig 1.ogg', author: 'Secretlondon', license: 'CC BY-SA 3.0' },
  },
  {
    id: 'foal', name: '망아지', cry: '히이잉', color: '#a8754a',
    photo: { file: 'Źrebię 767.jpg', author: 'Pleple2000', license: 'CC BY-SA 3.0' },
    sound: { file: 'Wiehern.ogg', author: 'Hü', license: '퍼블릭 도메인' },
  },
  {
    id: 'rabbit', name: '아기 토끼', cry: '깡충 깡충', color: '#cfc3b4',
    photo: { file: 'Baby rabbit - geograph.org.uk - 5009387.jpg', author: 'David P Howard (geograph.org.uk)', license: 'CC BY-SA 2.0' },
    sound: null,   // 토끼는 거의 소리를 안 내요 → 목소리로 '깡충 깡충'만
  },
];

export const commonsUrl = (file) => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replace(/ /g, '_'));

// 대사 (목소리 파일 id → 글). tools/voice-lines.mjs 가 이 목록으로 녹음 대본을 만들어요
export function voiceLines() {
  const lines = [
    ['hide', '어디 있지?'],
    ['hide2', '누가 숨었을까?'],
    ['start-cam', '얼굴을 손으로 가렸다가, 짠! 하고 열어 봐!'],
    ['start-touch', '덤불을 톡 눌러 봐!'],
    ['bye', '또 놀자! 안녕!'],
    ['all', '친구들이 모두 모였어! 짝짝짝!'],
    ['again', '또 숨어 볼까?'],
  ];
  for (const a of ANIMALS) {
    lines.push([`${a.id}-name`, `까꿍! 나는 ${a.name}${batchim(a.name) ? '이야' : '야'}!`]);
    lines.push([`${a.id}-cry`, a.cry + '!']);
  }
  return lines;
}

// 마지막 글자에 받침이 있으면 true (고양이야 / 강아지야 / 송아지야 …)
function batchim(word) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
}

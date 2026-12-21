# 이 저장소에서 일하는 AI 도구(Codex 등)에게

- 게임: 「까꿍! 숲속 친구」 — 0~4세 까꿍 놀이. 얼굴을 가렸다가 짠! 하면(카메라) 또는 덤불을 톡 누르면(폰) 덤불 뒤에서 진짜 아기 동물 사진이 튀어나와 이름과 울음소리를 들려줌. 점수·규칙 없음. 정적 사이트(빌드 도구 없음), Vercel 배포
- 커밋 이메일은 꼭 `165270616+yagungom@users.noreply.github.com`, 이름은 `yagungom` (회사 이메일 금지)
- 설명·커밋 메시지·문서는 한국어, 쉬운 말
- 보안 규칙: 외부 CDN·외부 스크립트 금지(CSP `script-src 'self' 'wasm-unsafe-eval'`), 인라인 스크립트·스타일 금지, 글자는 textContent 로만
- **그림 작업**(ChatGPT·Codex)은 `docs/CODEX.md` 를 따른다: `assets/art/`, `art/` 에 그림 파일만 추가하고 코드·문서는 고치지 않는다
- 아기 동물 사진(`assets/photos/`)·울음소리(`assets/sounds/`)는 위키미디어 공용의 무료 허락 자료. 출처는 `js/animals.js` 와 화면 '사진·소리 출처'에 있음. 바꾸거나 더할 땐 라이선스(CC0·CC BY·CC BY-SA·퍼블릭 도메인만, NC·ND 금지)와 저작자를 꼭 같이 적는다
- 그림·캐릭터는 실제 만화·게임 캐릭터를 닮지 않게, 로고·워터마크 없이, 적십자 표장 금지
- 카메라 영상은 기기 안에서만 처리(MediaPipe Pose, `vendor/`·`models/` 에 자체 호스팅, Apache-2.0 전문 포함)

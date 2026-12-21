# GPT(Codex) 작업 지시 — 까꿍! 숲속 친구 그림 5장

ChatGPT의 Codex(GitHub 연결, 웹이든 VS Code든)에게 아래 한 줄을 주면 됩니다.

> yagungom/kkakkung 저장소의 docs/CODEX.md 를 읽고 그대로 해 줘. 그림 5장을 그려서 저장소에 넣어 줘.

## 할 일

`docs/PROMPTS.md` 에 있는 그림 5장을 **Codex 자체 이미지 생성 기능**(ChatGPT 구독, API 키 없이)으로 그려서, 적힌 경로에 저장하고 GitHub에 올린다. 아기 동물 사진은 이미 있으니 그리지 않는다.

## 순서

1. 저장소 준비
   - 이 폴더가 `yagungom/kkakkung` 저장소인지 확인하고 `git pull` (없으면 `git clone https://github.com/yagungom/kkakkung`)
   - git 설정 (이 저장소에만): `git config user.name "yagungom"` / `git config user.email "165270616+yagungom@users.noreply.github.com"`
   - **회사 이메일로 커밋하지 말 것**
2. `docs/PROMPTS.md` 를 끝까지 읽는다. 특히 "게임이 그림을 쓰는 방식".
3. 1번부터 5번까지 **순서대로** 그린다. 각 프롬프트 앞에 "공통 스타일"을 붙인다. 2~5번은 1번을 참고 이미지로 함께 넣어 그림체를 맞춘다.
4. 한 장 만들 때마다 직접 열어 보고 확인한다. 틀리면 다시 그린다 (한 그림당 최대 3번).
   - [ ] 1번: 풀밭 위에 덤불·동물·사람이 없음, 해에 얼굴 없음
   - [ ] 2·3번: 칸이 정확히 가로 3 × 세로 2, 칸 순서가 PROMPTS.md 와 같음, 그림이 칸 밖으로 안 나감
   - [ ] 2번: 덤불 6개 크기·바닥 높이가 같음, 눈·얼굴 없음
   - [ ] 4번: 가운데가 투명하게 비어 있음
   - [ ] 글자·숫자·로고·워터마크 없음, 실제 캐릭터·상표와 안 닮음, 적십자 없음, 보라·분홍 그라데이션 없음
5. 확인이 끝난 그림은 **PNG로** 적힌 경로·이름 그대로 저장하고, 한 장마다 바로 커밋·push
   - 커밋 메시지: `그림: assets/art/forest-bg.png` 처럼 파일 경로
   - `git push origin main`
   - main 에 바로 push 할 수 없는 환경(ChatGPT 웹의 Codex 등)이면 그림 5장을 한 PR 로 올려도 된다. 제목은 `그림 5장 추가`. 머지는 Claude가 확인 뒤에 한다
6. 다 끝나면 만든 파일 목록과 다시 그린 횟수를 알려 준다.

## 하지 말 것

- 코드(`js/`, `css/`, `index.html`), `docs/`, `assets/photos/`, `assets/sounds/` 는 고치지 않는다. **그림 파일만 추가**
- 그림을 webp로 바꾸거나 자르거나 줄이지 않는다 (나중에 Claude가 정리)
- 아기 동물을 그리지 않는다 (진짜 사진을 씀)
- ChatGPT 웹 채팅창을 자동으로 조작하지 않는다 (OpenAI 약관 위반)
- 강제 푸시 금지. 브랜치는 main 이 기본, 안 되면 위처럼 PR 하나로
- 이미지 생성이 안 되는 환경이면 억지로 코드로 그리지 말고, 안 된다고 알려 준다

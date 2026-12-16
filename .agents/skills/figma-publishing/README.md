# Figma 검증 실행

저장소 루트에서 `pnpm install` 후 `pnpm dev`로 앱을 실행한다. 다른 터미널에서 아래 명령을 실행한다.

```sh
cd .agents/skills/figma-publishing
npm install --no-package-lock
npx playwright install chromium
mkdir -p work/desktop
cp -n inventory.example.json work/desktop/design-inventory.json
```

1. work/desktop에 원본 전체 화면 desktop.png와 조회 결과 영역 results.png를 1배율로 넣는다. 예시의 1440×900은 브라우저 뷰포트이며 전체 PNG는 스크롤 영역까지 포함한다. 섹션 PNG는 해당 요소의 테두리 바깥 경계에 맞춘다.
2. 예시는 제목 두 개만 검사한다. 실제 디자인에서 요소를 모두 세고 URL, 뷰포트, 선택자, 수량, PNG 경로를 수정한다. 원본과 보고서는 work 아래에서만 관리한다.
3. `node verify.mjs work/desktop/design-inventory.json`을 실행한다. 다른 화면과 상태는 별도 하위 폴더에서 반복한다. 시스템 Chromium을 사용하려면 CHROMIUM_PATH에 실행 파일 경로를 지정한다.
4. 같은 폴더의 report/report.json과 full.png, 섹션별 PNG, *.diff.png를 확인한다. 현재 실행의 JSON을 기준으로 판단한다. 크기가 다르면 비교를 중단하고 크기 오류를 기록한다. 자동 검사 실패 시 종료 코드는 1이다.

## 입력 기준

- elements에는 고유 id(영문, 숫자, 밑줄, 하이픈), CSS selector, 표시 예상 count를 지정한다. 선택 사항인 text는 각 요소의 양끝 공백을 제거한 표시 문구와 정확히 비교한다. 입력값, 위치, 크기, 스타일, 에셋, 구현 상태 등은 별도 필드에 기록해 수동 대조한다.
- sections에는 하나의 요소를 가리키는 selector와 원본 reference를 지정한다. PNG 경로는 JSON 위치 기준이다. maxDiff는 허용 픽셀 차이 비율이며 기본값은 전체 0.01, 섹션 0.02다. Pixelmatch의 개별 픽셀 색상 감도 threshold는 0.1이다.
- steps는 캡처 전 순서대로 실행한다. 예를 들어 `[{"action":"click","selector":"button:has-text('상세조회')"},{"action":"waitFor","selector":".ant-picker"}]`처럼 실제 화면에서 확인한 선택자를 쓴다. hover와 focus도 지원한다. 저장이나 삭제를 유발하는 버튼은 테스트 데이터에서만 조작한다.
- manual은 수동 검수 목록이다. 통과 여부를 직접 기록한다. 자동 검사로 디자인에만 존재하는 미등록 요소나 다른 레이어에 가려진 요소까지 판정할 수 없다. 수정 후에는 전체 검사를 다시 실행한다.

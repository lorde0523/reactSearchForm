# 로컬 모델에 전달하는 방법

압축을 풀고 프로젝트 루트에서 로컬 코딩 에이전트를 실행하세요. 이 폴더를 함께 읽을 수 있게 한 뒤 아래 문장을 전달하세요.

> field-review/LOCAL_REVIEW.md를 읽고 현재 프로젝트의 실제 필드와 reference/fields.js를 비교해 줘. 기존 구조 유지, 후보 교체, 기존 API를 보존한 내부 공통화 중 어느 쪽이 좋은지 근거를 제시하고, 검증된 범위에서 공통 코드와 테스트를 구현해 줘. 화면 수정 수와 공통 수정 수를 구분하고 FIELD_REVIEW.md를 작성해 줘.

파일을 직접 읽지 못하는 채팅 모델이라면 지시서, 기존 Form과 ControlField, SelectFields, 사용 화면, package.json, 후보 소스를 함께 제공하세요. 운영 데이터와 비밀값은 제외하세요.

## 비교용 컴포넌트

React Hook Form 7과 antd 5.22 이상 기준입니다. 별도 개발 페이지에 렌더링하세요. 컴포넌트 안에 form이 있으므로 기존 form 안에 넣지 마세요.

```jsx
import FieldComparison from './field-review/FieldComparison.js'

function Current({ form, track, options }) {
  // 아래 이름은 예시입니다. 실제 기존 필드와 래퍼를 그대로 사용하세요.
  return <>
    <ExistingInput name="title" rules={{ required: '필수 입력' }} onChange={track('title')} />
    <ExistingSelect name="team" options={options} allowClear onChange={track('team')} />
    <ExistingCheckbox name="active" onChange={track('active')}>활성</ExistingCheckbox>
    <ExistingInput standalone name="query" defaultValue="제출 제외" />
  </>
}

export default function ReviewPage() {
  return <FieldComparison Current={Current} />
}
```

양쪽에 같은 조작을 수행하세요. 이름 지우기 후 제출, 값 재입력, 팀 선택과 해제, 활성 전환, 운영 선택 버튼, 초기화를 차례로 확인하세요. query는 제출에서 빠져야 합니다. calls는 track에 연결된 콜백의 횟수와 마지막 인수 개수입니다. 두 폼은 독립적이며 자동으로 합격 여부를 판정하지 않습니다. title, team, active 외 필드는 Proposed와 Current에 같은 이름으로 함께 추가하세요. 비교 화면은 단순 JSON 값에 맞췄습니다.

reference/fields.js는 검토 대상이며 기존 프로젝트의 소스가 아닙니다. Node 22.15 이상에서 node reference/bindings.test.mjs로 후보의 모의 테스트를 실행할 수 있습니다.

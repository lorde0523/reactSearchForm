import { createElement as h, useState } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { Field } from './reference/fields.js'

const defaults = { title: '예시', team: 'dev', active: true }
const options = [{ value: 'dev', label: '개발' }, { value: 'ops', label: '운영' }]
const grid = { display: 'grid', gap: 12 }

export function Candidate({ track }) {
  return h('div', { style: grid },
    h(Field.Input, { name: 'title', allowClear: true, placeholder: '이름',
      rules: { required: '필수 입력' }, onChange: track('title') }),
    h(Field.Select, { name: 'team', allowClear: true, options, onChange: track('team') }),
    h(Field.Checkbox, { name: 'active', onChange: track('active') }, '활성'),
    h(Field.Input, { standalone: true, name: 'query', defaultValue: '제출 제외' }))
}

function Panel({ label, Fields, initial }) {
  const form = useForm({ defaultValues: { ...initial } })
  const values = useWatch({ control: form.control })
  const [calls, count] = useState({})
  const [result, save] = useState(null)
  const track = key => (...args) => count(prev => ({
    ...prev, [key]: { count: (prev[key]?.count ?? 0) + 1, args: args.length },
  }))
  const reset = () => {
    form.reset()
    count({})
    save(null)
  }
  const state = { values, calls, touched: form.formState.touchedFields, result }
  return h(FormProvider, { ...form },
    h('form', {
      noValidate: true,
      style: { ...grid, minWidth: 0, padding: 16, border: '1px solid #bbc6d1', borderRadius: 10 },
      onSubmit: form.handleSubmit(data => save({ submitted: data }),
        errors => save({ invalid: Object.keys(errors) })),
    },
    h('strong', null, label),
    h(Fields, { form, track, options }),
    h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 8 } },
      h('button', { type: 'button', onClick: () => form.setValue('team', 'ops') }, '운영 선택'),
      h('button', { type: 'button', onClick: reset }, '초기화'),
      h('button', { type: 'submit' }, '제출')),
    h('pre', { style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } },
      JSON.stringify(state, (k, v) => v === undefined ? '[undefined]' : v, 2))))
}

// 기존 구현이 없으면 빈 자리에 안내만 표시한다. 개발용 가상 데이터만 사용한다.
export default function FieldComparison({ Current, Proposed = Candidate, initial = defaults }) {
  return h('section', { style: { ...grid, gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))' } },
    Current ? h(Panel, { label: '기존 구현', Fields: Current, initial })
      : h('p', null, 'Current에 기존 프로젝트의 필드 컴포넌트를 연결하세요.'),
    h(Panel, { label: '공통화 후보', Fields: Proposed, initial }))
}

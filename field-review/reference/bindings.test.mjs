import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

// Node 22.15+ 전용. 실제 DOM을 만들지 않고 이벤트와 props 계약을 검사한다.
const mocks = {
  react: `
    export const useCallback = fn => fn
    export const forwardRef = fn => props => fn(props, null)
    export const createElement = (type, props, children) =>
      typeof type === 'function' ? type(props) : { type, ...props, children: children ?? props.children }
  `,
  'react-hook-form': `
    export const useFormContext = () => globalThis.ctx
    export function useController({control, name, defaultValue, disabled}) {
      const data = control.data
      if (!(name in data)) data[name] = defaultValue
      return {
        field: { name, value: data[name], disabled, ref() {},
          onChange(v) { data[name] = v }, onBlur() { control.touched = true } },
        fieldState: { invalid: control.invalid }
      }
    }
  `,
  antd: ['Input','InputNumber','Mentions','Select','AutoComplete','Cascader','TreeSelect',
    'Checkbox','Radio','Switch','DatePicker','TimePicker','Slider','Rate','ColorPicker',
    'Transfer','Upload','Dropdown','Segmented','Button'].map(key =>
      'export const ' + key + ' = new Proxy({}, {get: (_, k) => String(k)})'
    ).join('\n'),
}
const hooks = registerHooks({
  resolve(id, context, next) {
    if (!Object.hasOwn(mocks, id)) return next(id, context)
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(mocks[id]) }
  },
})
const { Field, createFields } = await import('./fields.js')
hooks.deregister()
assert.equal(Object.keys(Field).length, 29)
for (const Component of Object.values(Field)) {
  assert.equal(Component({ name: 'x', defaultValue: 'ok' }).defaultValue, 'ok')
}
const control = { data: {}, invalid: true }
globalThis.ctx = { control }
assert.equal(Field.Input({ defaultValue: 'free' }).defaultValue, 'free')
assert.equal(Field.Input({ name: 'x', standalone: true, value: 3 }).value, 3)
assert.deepEqual(control.data, {})
const event = { target: { value: 'abc' } }
const check = { target: { checked: true } }
const obj = { example: 123 }
const cases = {
  Input: [event, 'abc'], Password: [event, 'abc'], TextArea: [event, 'abc'],
  Search: [event, 'abc'], OTP: [['1','2'], '12', 'value', 'onInput'],
  InputNumber: [0, 0], Mentions: ['@a','@a'], AutoComplete: ['b','b'],
  Select: [undefined, null], TreeSelect: [1,1], Cascader: [['a'],['a']],
  Transfer: [[1],[1],'targetKeys'], Segmented: ['a','a'],
  Checkbox: [check,true,'checked'], CheckboxGroup: [[1],[1]],
  Switch: [false,false,'checked'], Radio: [check,true,'checked'],
  RadioButton: [check,true,'checked'], RadioGroup: [event,'abc'],
  DatePicker: [obj,obj], RangePicker: [[obj,null],[obj,null]],
  TimePicker: [null,null], TimeRangePicker: [[obj,obj],[obj,obj]],
  Slider: [[2,7],[2,7]], Rate: [4,4], ColorPicker: [obj,obj],
  Upload: [{fileList:[obj]},[obj],'fileList'], Dragger: [{fileList:[]},[],'fileList'],
}
for (const [name, [arg, expected, prop = 'value', trigger = 'onChange']] of Object.entries(cases)) {
  let calls = 0
  const node = Field[name]({ name, [trigger]: (...args) => {
    calls++
    assert.deepEqual(args, [arg, 'extra'])
  } })
  node[trigger](arg, 'extra')
  assert.equal(calls, 1)
  assert.deepEqual(control.data[name], expected, name)
  assert.deepEqual(Field[name]({name})[prop], expected, name)
}
const menu = Field.Dropdown({ name:'menu' })
menu.menu.onClick({key:'one'})
assert.deepEqual(Field.Dropdown({ name:'menu' }).menu.selectedKeys, ['one'])
assert.equal(Field.Input({name:'x'}).status, 'error')
assert.equal(Field.Switch({name:'enabled',defaultChecked:true}).checked, true)
assert.deepEqual(Field.Select({name:'tags', mode:'tags'}).value, [])
const custom = createFields({ Select:'Custom' }, {
  Select: { trigger:'onPick', getValueFromEvent: item => item.id },
})
const node = custom.Field.Select({name:'dept'})
assert.equal(node.type, 'Custom')
node.onPick({id: 5})
assert.equal(control.data.dept, 5)
console.log('PASS: 29 fields, standalone, event forwarding, overrides')

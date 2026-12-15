import { createElement as h, forwardRef, useCallback } from 'react'
import { useController, useFormContext } from 'react-hook-form'
import {
  Input, InputNumber, Mentions, Select, AutoComplete, Cascader, TreeSelect,
  Checkbox, Radio, Switch, DatePicker, TimePicker, Slider, Rate, ColorPicker,
  Transfer, Upload, Dropdown, Segmented, Button,
} from 'antd'

const first = value => value
const textValue = event => event.target.value
const booleanValue = event => event.target.checked
const emptyList = () => []
const selectEmpty = props =>
  ['multiple', 'tags'].includes(props.mode) || props.multiple || props.treeCheckable
    ? [] : null

function setRef(ref, instance) {
  if (typeof ref === 'function') ref(instance)
  else if (ref) ref.current = instance
}

// 컴포넌트 생성은 렌더 함수 밖에서 한 번만 실행한다.
export function createFormField(Component, {
  valuePropName = 'value',
  defaultPropName = 'defaultValue',
  trigger = 'onChange',
  getValueFromEvent = first,
  empty = null,
  status = false,
  supportsRef = true,
  passName = false,
  blurOnChange = false,
} = {}) {
  function Bound({ options, control, outerRef }) {
    const {
      name, rules, shouldUnregister, disabled, onBlur, renderError,
      [defaultPropName]: initial, [valuePropName]: ignored,
      [trigger]: original, ...rest
    } = options
    const fallback = typeof empty === 'function' ? empty(options) : empty
    const { field, fieldState } = useController({
      name, control, rules, shouldUnregister, disabled,
      defaultValue: initial === undefined ? fallback : initial,
    })
    const ref = useCallback(node => {
      field.ref(node)
      setRef(outerRef, node)
    }, [field.ref, outerRef])

    const props = {
      ...rest,
      [valuePropName]: field.value === undefined ? fallback : field.value,
      [trigger]: (...args) => {
        const next = getValueFromEvent(...args)
        field.onChange(next === undefined ? fallback : next)
        if (blurOnChange) field.onBlur()
        original?.(...args)
      },
    }
    if (!blurOnChange || onBlur) {
      props.onBlur = (...args) => {
        field.onBlur()
        onBlur?.(...args)
      }
    }
    if (field.disabled !== undefined) props.disabled = field.disabled
    if (supportsRef) props.ref = ref
    if (passName) props.name = field.name
    if (status && fieldState.invalid) props.status = 'error'
    const input = h(Component, props)
    return renderError ? renderError(input, fieldState.error) : input
  }

  const Field = forwardRef(function Field({
    standalone = false, control, rules, shouldUnregister, renderError, ...props
  }, ref) {
    const context = useFormContext()
    const active = control ?? context?.control
    if (standalone || !active || !props.name) {
      return h(Component, ref ? { ...props, ref } : props)
    }
    return h(Bound, {
      control: active, outerRef: ref,
      options: { ...props, rules, shouldUnregister, renderError },
    })
  })
  Field.displayName = 'Field(' + (Component.displayName || Component.name || 'Custom') + ')'
  return Field
}

// 기본 Dropdown은 선택 입력이 아니므로 연동 모드에서만 메뉴 선택을 값으로 변환한다.
function BoundMenu({ name, control, rules, shouldUnregister, defaultValue = null,
  value, onChange, menu = {}, disabled, renderError, children, ...rest }) {
  const { field, fieldState } = useController({
    name, control, rules, defaultValue, shouldUnregister, disabled,
  })
  const selectedKeys = field.value == null ? [] : [String(field.value)]
  const input = h(Dropdown, {
    ...rest, disabled: field.disabled ?? disabled,
    menu: {
      ...menu, selectable: true, multiple: false, selectedKeys,
      onClick(info) {
        field.onChange(info.key)
        field.onBlur()
        menu.onClick?.(info)
        onChange?.(info.key, info)
      },
    },
  }, typeof children === 'function' ? children(field.value) :
    children ?? h(Button, { ref: field.ref }, selectedKeys[0] ?? '선택'))
  return renderError ? renderError(input, fieldState.error) : input
}

function DropdownField({ standalone, control, rules, shouldUnregister, renderError, ...props }) {
  const context = useFormContext()
  const active = control ?? context?.control
  if (standalone || !active || !props.name) return h(Dropdown, props)
  return h(BoundMenu, { ...props, control: active, rules, shouldUnregister, renderError })
}

const text = { empty: '', getValueFromEvent: textValue, status: true, passName: true }
const checked = { valuePropName: 'checked', defaultPropName: 'defaultChecked', empty: false }
const choice = { status: true, empty: selectEmpty }
const group = { supportsRef: false, blurOnChange: true }
const files = {
  ...group, valuePropName: 'fileList', defaultPropName: 'defaultFileList',
  getValueFromEvent: info => info.fileList, empty: emptyList,
}
const date = { status: true, empty: props => props.multiple ? [] : null }

// 커스텀 라이브러리는 필요한 컴포넌트만 교체한다. 각 키는 독립적이다.
export function createFields(overrides = {}, configs = {}) {
  const definitions = {
    InputFields: {
      Input: [Input, text],
      Password: [Input.Password, text],
      Search: [Input.Search, text],
      TextArea: [Input.TextArea, text],
      OTP: [Input.OTP, { empty: '', trigger: 'onInput',
        getValueFromEvent: digits => digits.join(''), blurOnChange: true }],
      InputNumber: [InputNumber, { status: true }],
      Mentions: [Mentions, { status: true, empty: '' }],
    },
    SelectFields: {
      Select: [Select, choice],
      AutoComplete: [AutoComplete, { status: true, empty: '' }],
      TreeSelect: [TreeSelect, choice],
      Cascader: [Cascader, { status: true, empty: emptyList }],
      Transfer: [Transfer, { ...group, valuePropName: 'targetKeys', empty: emptyList }],
      Segmented: [Segmented, group],
    },
    CheckFields: {
      Checkbox: [Checkbox, { ...checked, getValueFromEvent: booleanValue }],
      CheckboxGroup: [Checkbox.Group, { ...group, empty: emptyList }],
      Switch: [Switch, checked],
      Radio: [Radio, { ...checked, getValueFromEvent: booleanValue }],
      RadioButton: [Radio.Button, { ...checked, getValueFromEvent: booleanValue }],
      RadioGroup: [Radio.Group, { ...group, passName: true, getValueFromEvent: textValue }],
    },
    DateFields: {
      DatePicker: [DatePicker, date],
      RangePicker: [DatePicker.RangePicker, { status: true }],
      TimePicker: [TimePicker, { status: true }],
      TimeRangePicker: [TimePicker.RangePicker, { status: true }],
    },
    OtherFields: {
      Slider: [Slider, { empty: p => p.range ? [p.min ?? 0, p.max ?? 100] : p.min ?? 0 }],
      Rate: [Rate, { empty: 0 }],
      ColorPicker: [ColorPicker, { ...group }],
      Upload: [Upload, files],
      Dragger: [Upload.Dragger, files],
    },
  }
  const groups = {}
  for (const [groupName, entries] of Object.entries(definitions)) {
    groups[groupName] = {}
    for (const [key, [base, config]] of Object.entries(entries)) {
      groups[groupName][key] = createFormField(overrides[key] ?? base, {
        ...config, ...configs[key],
      })
    }
  }
  groups.SelectFields.Dropdown = overrides.Dropdown
    ? createFormField(overrides.Dropdown, configs.Dropdown)
    : DropdownField
  const Field = Object.assign({}, ...Object.values(groups))
  return { ...groups, Field }
}

export const { Field, InputFields, SelectFields, CheckFields, DateFields, OtherFields } = createFields()

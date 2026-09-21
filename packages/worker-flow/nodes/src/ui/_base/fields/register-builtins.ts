import { registerField } from './registry'
import {
  CodeJsonField,
  NumberField,
  SelectField,
  TextAreaField,
  TextField,
  VarSelect,
} from './components'

let done = false

/** 幂等注册内置字段；宿主可再 registerField 扩展。 */
export function ensureBuiltinFields() {
  if (done) return
  registerField('text', TextField)
  registerField('textarea', TextAreaField)
  registerField('number', NumberField)
  registerField('select', SelectField)
  registerField('variable', VarSelect)
  registerField('code', CodeJsonField)
  registerField('json', CodeJsonField)
  done = true
}

ensureBuiltinFields()

export type FormFieldType =
  'text' | 'textarea' | 'number' | 'select' | 'variable' | 'input-vars' | 'code' | 'json'

export type FormFieldSchema = {
  name: string
  label: string
  type: FormFieldType
  required?: boolean
  placeholder?: string
  /** 为 true 时用 VariableInput（可插入上游变量）；可与 textarea/code/json 组合 */
  variables?: boolean
  options?: Array<{ label: string; value: string }>
  rows?: number
  hint?: string
  widget?: string
}

export type FormSchema = {
  type: string
  title?: string
  description?: string
  fields: FormFieldSchema[]
}

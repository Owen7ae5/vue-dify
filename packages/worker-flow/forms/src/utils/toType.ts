import type { FormFieldType } from '@mg/worker-flow-core/domain/form-schema'

/**
 * 将通用类型转换为 FormFieldType
 * 参考 Dify 的 toType 实现
 */
export function toType(type: string): FormFieldType {
  const typeMap: Record<string, FormFieldType> = {
    string: 'text',
    text: 'textarea',
    number: 'number',
    integer: 'number',
    float: 'number',
    boolean: 'select',
    select: 'select',
    multiselect: 'select',
    array: 'json',
    object: 'json',
    json: 'json',
    code: 'code',
    variable: 'variable',
    'input-vars': 'input-vars',
  }

  return typeMap[type] || 'text'
}

/**
 * 将类型数组转换为 FormFieldType
 */
export function typesToFormFields(
  types: Array<{ name: string; type: string; label?: string; required?: boolean }>,
) {
  return types.map((item) => ({
    name: item.name,
    label: item.label || item.name,
    type: toType(item.type),
    required: item.required || false,
  }))
}

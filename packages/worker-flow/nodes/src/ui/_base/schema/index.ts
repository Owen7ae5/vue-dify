/**
 * schema-only 节点用：FormRenderer + 字段注册表。有自定义 Panel 的节点不要走这里。
 */
export type { FormFieldSchema, FormFieldType, FormSchema } from './formSchema'
export { default as FormRenderer } from './FormRenderer.vue'
export { default as FieldRenderer } from './FieldRenderer.vue'
export { registerField, getFieldComponent, listRegisteredFields } from './registry'
export type { FieldRegistryKey } from './registry'
export { ensureBuiltinFields } from './register-builtins'
export { toType, typesToFormFields } from './toType'

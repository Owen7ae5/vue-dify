import type { Component } from 'vue'
import type { FormFieldType } from '@mg/worker-flow-core/domain/form-schema'

/** 内置 FormFieldType + 宿主自定义 type 名；不用 `FormFieldType | string`（会被 string 吞掉并告警）。 */
export type FieldRegistryKey = FormFieldType | (string & {})

const registry = new Map<string, Component>()

export function registerField(type: FieldRegistryKey, component: Component) {
  registry.set(type, component)
}

export function getFieldComponent(type: FieldRegistryKey): Component | undefined {
  return registry.get(type)
}

export function listRegisteredFields(): string[] {
  return [...registry.keys()]
}

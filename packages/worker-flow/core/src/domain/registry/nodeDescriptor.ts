import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'

/**
 * 节点逻辑描述符。不含 Vue 组件——卡片 / Panel / 外壳在 @mg/worker-flow-nodes。
 */
export type CreatedNode<T = Record<string, unknown>> = {
  id: string
  type: BlockEnum
  position: { x: number; y: number }
  data: T
}

export type NodeDescriptorLogic<T = Record<string, unknown>> = {
  type: BlockEnum
  defaultData: () => T
  create: (position: { x: number; y: number }, id: string) => CreatedNode<T>
  serialize?: (data: T) => T
  deserialize?: (data: T) => T
  migrate?: (data: T, fromVersion: string) => T
}

export function identityMigrate<T>(data: T, _fromVersion: string): T {
  return data
}

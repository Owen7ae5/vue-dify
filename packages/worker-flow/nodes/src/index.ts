import { bindNodeRules } from '@mg/worker-flow-core/domain/node-rules'
import { loadDefinitions } from './core/load-definitions'
import { createNodeRulesAdapter } from './core/registry/adapter'
import { createNodeRegistry } from './core/registry/registry'

/**
 * 生产注册表单例。本文件有意不 import `./ui`：壳组件是 Vue SFC，逻辑测试跑
 * 在 node 环境，从这里拉进来会让 300+ 个非组件用例全部依赖 happy-dom。
 */
export const nodeRegistry = createNodeRegistry(loadDefinitions())
export const productionNodeRules = createNodeRulesAdapter(nodeRegistry)

export function bindProductionNodeRules() {
  bindNodeRules(productionNodeRules)
}

/** 当前构建中确实注册了实现的节点类型。DSL 契约仍用 `BlockEnum`（含占位成员）。 */
export type RegisteredBlock = ReturnType<typeof nodeRegistry.list>[number]['type']

export { BLOCK_GROUP_ORDER, BLOCK_GROUP_TITLE } from './core/registry/types'
export { mapSchemaType } from './core/shared'
export type {
  BlockGroup,
  BlockLucideIcon,
  BlockMeta,
  NodeKind,
  NodePreview,
  SourceHandle,
} from './core/registry/types'
export type { NodeDefinition, NodeIssue } from './core/registry/types'
export type { NodeRegistry } from './core/registry/registry'
export {
  WORKFLOW_OPTION_HOST_KEY,
  provideWorkflowOptionHost,
  useWorkflowOptionHost,
} from './core/host'
export type { WorkflowOptionHost, WorkflowOption } from './core/host'

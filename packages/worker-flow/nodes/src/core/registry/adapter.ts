import type { NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { NodeRegistry } from './registry'

/**
 * 把注册表适配成 domain 层要求的 `NodeRules`。
 *
 * domain 不 import `@/nodes`，而是通过 `bindNodeRules` 接收这组函数，从而在零框架
 * 依赖的前提下使用节点规则。这层适配器的存在让注册表可以自由重命名方法（`kindOf`
 * 而非 `getNodeKind`），而 domain 的契约保持不变。
 */
export function createNodeRulesAdapter(registry: NodeRegistry): NodeRules {
  return {
    getNodeKind: registry.kindOf,
    isContainerType: registry.isContainer,
    isAnchorType: registry.isAnchor,
    isProtectedType: registry.isProtected,
    isStartType: (type) => Boolean(registry.get(type)?.rules?.isStart),
    isEndType: (type) => Boolean(registry.get(type)?.rules?.isEnd),
    isEntryType: (type) =>
      Boolean(registry.get(type)?.rules?.isEntry || registry.get(type)?.rules?.isStart),
    canBeConnectionSource: registry.canBeSource,
    canBeConnectionTarget: registry.canBeTarget,
    getDefaultNodeData: registry.defaultDataOf,
    getSourceHandles: registry.sourceHandlesOf,
    getNodeOutputVars: registry.outputVarsOf,
    getAvailableNextBlocks: registry.nextBlocksOf,
    getAvailablePrevBlocks: registry.prevBlocksOf,
    getInsertableBlocks: (sourceType, _targetType, context) =>
      registry.insertableBlocksOf(sourceType, context),
    getPaletteBlocks: registry.paletteBlocksOf,
    validateNode: registry.validateNode,
    hasRegisteredType: (type) => registry.has(type as BlockEnum),
  }
}

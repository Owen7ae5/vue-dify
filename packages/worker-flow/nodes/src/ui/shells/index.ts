import { markRaw, type Component } from 'vue'
import type { NodeKind } from '@mg/worker-flow-core/domain/node-rules'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import AnchorNode from './AnchorNode.vue'
import BaseNode from './BaseNode.vue'
import ContainerNode from './ContainerNode.vue'
import NoteNode from './NoteNode.vue'
import UnknownNode from './UnknownNode.vue'

/**
 * 画布外壳。五种 kind 都同步导入 + markRaw，避免首帧闪一下空壳。
 *
 * 不进 `createNodeRegistry`：注册表必须能在 node 环境的逻辑测试里跑，import `.vue`
 * 会把整条链路拖进 happy-dom。外壳按 `kind` 映射，定义里只声明 kind 字符串。
 *
 * Note 只读态不碰 Lexical。颜色 / 更多工具栏跟壳一起同步挂上；编辑会话
 * （Provider、格式条、Lexical）由 `NoteNode.vue` 内部 `defineAsyncComponent` 拉。
 */
export const NODE_SHELLS: Record<
  NodeKind,
  { component: Component; container?: boolean; anchor?: boolean; note?: boolean; unknown?: boolean }
> = {
  base: { component: markRaw(BaseNode) },
  container: { component: markRaw(ContainerNode), container: true },
  anchor: { component: markRaw(AnchorNode), anchor: true },
  note: { component: markRaw(NoteNode), note: true },
  unknown: { component: markRaw(UnknownNode), unknown: true },
}

export function shellFor(type: BlockEnum): Component {
  return NODE_SHELLS[nodeRegistry.kindOf(type)].component
}

export { default as NodeCard } from './BaseNode.vue'
export { default as AnchorNode } from './AnchorNode.vue'
export { default as BaseNode } from './BaseNode.vue'
export { default as ContainerNode } from './ContainerNode.vue'
export { default as NoteNode } from './NoteNode.vue'
export { default as UnknownNode } from './UnknownNode.vue'
export { useNoteTyping } from './useNoteTyping'

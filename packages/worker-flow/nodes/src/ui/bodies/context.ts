import { inject, provide } from 'vue'
import type { ComputedRef, InjectionKey } from 'vue'
import type {
  BlockEnum,
  CommonNodeType,
  NodeByType,
  NodeOutPutVar,
  VarType,
} from '@mg/worker-flow-core/types/workflow'

type NodeViewBase = {
  nodeId: string
  type: BlockEnum
  data: ComputedRef<CommonNodeType>
  selected: ComputedRef<boolean>
  /** 本节点的上游变量分组（自封 nodeId，body 不再回传 id） */
  upstreamVars: (expected?: VarType) => NodeOutPutVar[]
}

/**
 * 画布 body 的宿主上下文，与面板侧 PanelHost / usePanelCommit 对称：
 * BaseNode provide 一次，body 及其子组件经 useNodeView 取回（含类型收窄）。
 * 后续要加 handles / readonly / 分支上下文时只动这里，不改各 body 的签名。
 */
export type NodeView<B extends BlockEnum = BlockEnum> = Omit<NodeViewBase, 'type' | 'data'> & {
  type: B
  data: ComputedRef<NodeByType[B]>
}

const NODE_VIEW: InjectionKey<NodeViewBase> = Symbol('node-view')

export function provideNodeView(view: NodeViewBase) {
  provide(NODE_VIEW, view)
}

export function useNodeView<B extends BlockEnum>(_type?: B): NodeView<B> {
  const view = inject(NODE_VIEW, null)
  if (!view) throw new Error('useNodeView 必须在节点 body 内使用（由 BaseNode 提供）')
  return view as NodeView<B>
}

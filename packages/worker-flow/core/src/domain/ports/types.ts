import type { NodeRules } from '../node-rules'
import type { SelectorAnchor } from '../chrome'
import type { PopoverPlacement } from '../chrome/popover'
import type { NodeIssueBadge } from '../validation'
import type { BlockEnum, CommonNodeType, NodeOutPutVar, VarType } from '../../types/workflow'

/** 无 Vue 依赖的只读引用形状（兼容 computed / ref）。 */
export type ReadableRef<T> = { readonly value: T }

/**
 * 编辑态图命令端口。实现在 editor；nodes 只 inject。
 * 结构类型：实现可含更多方法，nodes 只依赖下列成员。
 */
export type GraphActions = {
  rules?: NodeRules
  beginPreview: () => boolean
  commitPreview: () => void
  previewNodeData: (id: string, patch: Record<string, unknown>) => void
  previewNodeSize: (id: string, width: number, height: number) => void
  syncParentContainer: (id: string) => void
  updateNodeData: (
    id: string,
    patch: Record<string, unknown>,
    expect?: BlockEnum | readonly BlockEnum[],
  ) => void
  promoteNode: (id: string, type: BlockEnum, keep?: Record<string, unknown>) => void
  selectNode: (id: string | null, options?: { openPanel?: boolean }) => void
  openSelector: (
    sourceId: string,
    sourceHandle?: string,
    position?: SelectorAnchor | { x: number; y: number },
  ) => void
  openBeforeSelector: (
    targetId: string,
    targetHandle?: string,
    position?: SelectorAnchor | { x: number; y: number },
  ) => void
  toggleNodeMenu: (
    nodeId: string,
    position: {
      x: number
      y: number
      anchor?: { x: number; y: number; width: number; height: number }
      placement?: PopoverPlacement
      offset?: number
    },
  ) => void
  /** 画布只读查询：nodeId 的上游变量分组（实现侧可附加 sys/env 等虚拟组）。 */
  getUpstreamVars: (nodeId: string, expected?: VarType) => NodeOutPutVar[]
}

export type NodeChildBox = {
  position: { x: number; y: number }
  width?: number
  height?: number
  data?: CommonNodeType
}

/** 节点壳 UI / 读图助手。不含 editor store 类型。 */
export type NodeChromeApi = {
  clicked: ReadableRef<boolean>
  adding: ReadableRef<boolean>
  canAddNext: ReadableRef<boolean>
  canAddPrev: ReadableRef<boolean>
  showMore: ReadableRef<boolean>
  morePinned: ReadableRef<boolean>
  capabilities: ReadableRef<{
    containerResize: boolean
    noteInteract: boolean
  }>
  selectedNodeId: ReadableRef<string | null>
  onSelect: (options?: { openPanel?: boolean }) => void
  onAdd: (event: MouseEvent, anchor: SelectorAnchor, handleId?: string) => void
  onAddPrev: (event: MouseEvent, anchor: SelectorAnchor) => void
  getNodeSize: (id: string) => { width?: number; height?: number } | undefined
  listChildBoxes: (parentId: string) => NodeChildBox[]
  closeMenus: () => void
  actions: GraphActions
}

export type NodeChromeFactory = (nodeId: () => string) => NodeChromeApi

export type NodeValidationApi = {
  badgeOf: (id: string) => NodeIssueBadge | null
}

/** Note 链接浮层等轻量 chrome（通知 / 主题 / 关菜单）。 */
export type EditorChromeUi = {
  flashNotice: (message: string) => void
  isDark: ReadableRef<boolean>
  closeMenus: () => void
}

/** 宿主侧模型/工具/知识库名单（面板 inject，不进 DSL）。 */
export type WorkflowHostOption = {
  label: string
  value: string
}

export type WorkflowHost = {
  listProviders?: () => Promise<WorkflowHostOption[]>
  listModels?: (provider?: string) => Promise<WorkflowHostOption[]>
  listTools?: () => Promise<WorkflowHostOption[]>
  listDatasets?: () => Promise<WorkflowHostOption[]>
  listAgents?: () => Promise<WorkflowHostOption[]>
}

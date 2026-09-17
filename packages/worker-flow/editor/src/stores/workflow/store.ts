import { computed, markRaw, reactive, ref, shallowRef } from 'vue'
import useContext from '@mg/worker-flow-editor/stores/use-context'
import { DEFAULT_VIEWPORT } from '@mg/worker-flow-core/constants/workflow'
import {
  canAddPrevTo,
  cloneGraph,
  indexChildrenByParent,
  indexIncomingTargets,
  markSelected,
} from '@mg/worker-flow-core/domain/graph'
import { persistLayers, presentGraph } from '@mg/worker-flow-core/domain/canvas'
import {
  copyViewport,
  detachGraph,
  selectedIdOf,
} from '@mg/worker-flow-editor/stores/canvas-helpers'
import { anyReplaced } from '@mg/worker-flow-core/utils/array'
import type { AppMode } from '@mg/worker-flow-core/types/workflow'
import type {
  PersistentGraph,
  PresentedGraph,
  Viewport,
  WorkflowGraph,
  WorkflowNode,
} from '@mg/worker-flow-core/types/workflow'
import type { InPlaceNodePatch } from './index.type'

function markNodeConfigRaw(node: WorkflowNode): WorkflowNode {
  const data = node.data as Record<string, unknown>
  const config = data.config
  if (!config || typeof config !== 'object') return node

  return {
    ...node,
    data: {
      ...data,
      config: markRaw(config),
    } as unknown as WorkflowNode['data'],
  }
}

/**
 * 工作流图状态：节点 / 边 / 视口。不得依赖 canvas 交互 / ui / history。
 */
export function createWorkflowStore() {
  const nodes = shallowRef<WorkflowNode[]>([])
  const edges = shallowRef<WorkflowGraph['edges']>([])
  const incomingTargets = shallowRef(new Set<string>())
  /** setGraph 重建；applySelection / mutateNodeInPlace 不重建。 */
  const childrenByParent = shallowRef(new Map<string, WorkflowNode[]>())
  /** vue-flow 视口单向镜像，只服务导出。反向只走命令式 setViewport。 */
  const viewport = ref<Viewport>({ ...DEFAULT_VIEWPORT })
  /**
   * 上次投影到 `node.selected` 的单选 id。
   * `undefined` 表示多选（框选走 setGraph）或尚未从当前 nodes 读过。
   */
  let projectedSelectedId: string | null | undefined

  const graph = computed<WorkflowGraph>(() => ({
    nodes: nodes.value,
    edges: edges.value,
    viewport: viewport.value,
  }))

  /**
   * 只收呈现态。写入时强制 `expandParent: false`，否则 vue-flow 拖子节点会把父盒撑飞。
   * 未变的 nodes/edges 保持原引用。
   */
  const dirty = ref(false)

  function markDirty() {
    dirty.value = true
  }

  function markSaved() {
    dirty.value = false
  }

  function canAddPrevNode(id: string, mode: AppMode) {
    if (incomingTargets.value.has(id)) return false
    return canAddPrevTo({ nodes: nodes.value, edges: edges.value }, id, mode)
  }

  function setGraph(next: PresentedGraph) {
    if (next.viewport) viewport.value = copyViewport(next.viewport)

    const nodesUnchanged = next.nodes === nodes.value
    const edgesUnchanged = next.edges === edges.value
    // noop 写（引用未变）不标脏——真实编辑才翻转 dirty。
    if (nodesUnchanged && edgesUnchanged) return
    markDirty()

    if (nodesUnchanged) {
      edges.value = next.edges
      incomingTargets.value = indexIncomingTargets(next.edges)
      return
    }

    const nextNodes = next.nodes.map((node) => {
      if (!node.expandParent) return node
      return { ...node, expandParent: false }
    })
    nodes.value = anyReplaced(next.nodes, nextNodes) ? nextNodes : next.nodes
    childrenByParent.value = indexChildrenByParent(nodes.value)
    projectedSelectedId = selectedIdOf(nodes.value)
    if (!edgesUnchanged) {
      edges.value = next.edges
      incomingTargets.value = indexIncomingTargets(next.edges)
    }
  }

  function clearSelectedEdges() {
    const nextEdges = edges.value.map((edge) => {
      if (!edge.selected) return edge
      return { ...edge, selected: false }
    })
    if (anyReplaced(edges.value, nextEdges)) edges.value = nextEdges
  }

  /**
   * 把单选投影到 `node.selected`。只重建变化的 1-2 个节点对象，数组仍换新引用
   * （vue-flow 靠这个感知选中）。框选多选由 setGraph 写入，下次投影会先扫一遍。
   */
  function applySelection(id: string | null) {
    if (projectedSelectedId === undefined) {
      projectedSelectedId = selectedIdOf(nodes.value)
    }
    if (projectedSelectedId === id) {
      clearSelectedEdges()
      return
    }

    const prevId = projectedSelectedId
    const nextNodes = nodes.value.map((node) => {
      if (prevId !== undefined && node.id !== prevId && node.id !== id) return node
      const selected = node.id === id
      if (Boolean(node.selected) === selected) return node
      return { ...node, selected }
    })
    if (anyReplaced(nodes.value, nextNodes)) nodes.value = nextNodes
    clearSelectedEdges()
    projectedSelectedId = id
  }

  function syncViewport(next: Viewport) {
    const cur = viewport.value
    if (cur.x === next.x && cur.y === next.y && cur.zoom === next.zoom) return
    viewport.value = { x: next.x, y: next.y, zoom: next.zoom }
  }

  /** 投影 + 写图 + 视口回写，不动 dirty。hydrate/apply 的公共底。 */
  function writeGraph(next: WorkflowGraph, selectId: string | null) {
    const nodesWithRawConfig = next.nodes.map(markNodeConfigRaw)
    setGraph(presentGraph(markSelected({ ...next, nodes: nodesWithRawConfig }, selectId), selectId))
    viewport.value = copyViewport(next.viewport)
  }

  /** 整份文档替换：缺视口则回到 DSL 默认，不能沿用上一份图的镜头。 */
  function hydrateGraph(next: WorkflowGraph, selectId: string | null) {
    writeGraph(next, selectId)
    dirty.value = false
  }

  /** 普通编辑提交：与 hydrate 同一条写图路径，但保留 setGraph 标脏。 */
  function applyGraph(next: WorkflowGraph, selectId: string | null) {
    writeGraph(next, selectId)
  }

  function snapshot(): PersistentGraph {
    // 刻意不带 viewport：平移画布不能污染撤销栈。
    return markRaw(
      cloneGraph(persistLayers(detachGraph({ nodes: nodes.value, edges: edges.value }))),
    )
  }

  function restore(next: PersistentGraph, selectId: string | null) {
    setGraph(presentGraph(cloneGraph(next), selectId))
  }

  /**
   * 就地更新单个节点，不替换 nodes 数组。
   *
   * 用于拖拽/缩放/输入等高频预览：vue-flow 持有同一节点对象引用，就地写入可跳过
   * 整数组 diff。代价是 `nodes` shallowRef 的 watch/computed 全部不触发——
   * `validationStore` 的 per-node 校验、`useNodeData`、`ui.selectedData` 在
   * 手势期间读到的都是旧值，要等下一次 `setGraph` 才收敛。因此只允许写入
   * vue-flow 会重新读取的字段。禁止 `position`——那会与 vue-flow 内部状态打架。
   */
  function mutateNodeInPlace(id: string, patch: InPlaceNodePatch) {
    const node = nodes.value.find((item) => item.id === id)
    if (!node) return
    if ('width' in patch && patch.width !== undefined) node.width = patch.width
    if ('height' in patch && patch.height !== undefined) node.height = patch.height
    if ('style' in patch) node.style = patch.style
    if ('data' in patch && patch.data !== undefined) node.data = patch.data
    if ('expandParent' in patch) node.expandParent = patch.expandParent
  }

  return reactive({
    nodes,
    edges,
    incomingTargets,
    childrenByParent,
    viewport,
    graph,
    dirty,
    setGraph,
    applySelection,
    syncViewport,
    hydrateGraph,
    applyGraph,
    snapshot,
    restore,
    mutateNodeInPlace,
    markDirty,
    markSaved,
    canAddPrevNode,
  })
}

const [provideWorkflowStore, injectWorkflowStore] = useContext(
  { name: 'WorkflowStore', key: Symbol.for('mg.wf.WorkflowStore') },
  createWorkflowStore,
)

export const useProvideWorkflowStore = provideWorkflowStore

export function peekWorkflowStore() {
  return injectWorkflowStore()
}

export function useWorkflowStore() {
  return injectWorkflowStore('useWorkflowStore')
}

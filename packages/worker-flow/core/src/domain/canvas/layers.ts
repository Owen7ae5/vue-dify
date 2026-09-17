/**
 * Layer：把「持久叠序」和「画布瞬时提升」拆开，避免 Click / 框选 / 拖拽把 zIndex
 * 写进历史或 DSL。
 *
 * 顶层流程节点各占一个 `stack`（后插入的更大）。画布 z 的编码是
 * `PROCESS_Z_BASE + stack * NODE_Z_STEP + role + band * LAYER_LIFT`：
 * - `PROCESS_Z_BASE = 2`：流程节点整体压过 Note（0）和顶层边（1）。Vue Flow
 *   1.48 viewport `overflow:clip` 会把负 z 裁掉，所以 Note 不能再用 -2。
 * - `NODE_Z_STEP = 3`：同一组里容器 < 内部边与子节点；Vue Flow 嵌套
 *   `max(parent, child)+1` 也挤不进下一组。
 * - `role`：顶层节点 0，容器内子节点 / 内部边 1。顶层边钉在 `EDGE_Z_INDEX`，
 *   压过 Note、低于流程节点。这套数字只有边和节点共享层叠上下文才成立；
 *   `.vue-flow__nodes` 不能 `isolation` / `z-index`，否则内部边会整层压过所有节点。
 * - `band`：0 静息；1 给 Click / 框选（`LAYER_LIFT`）；2 给正在拖的根
 *   （`2 * LAYER_LIFT`）。拖的那一组必须压过已选中的组，否则会钻到选中容器下面。
 *
 * `LAYER_LIFT` 只存在于 `PresentedGraph`。`persistLayers` / 历史 / YAML 必须落回
 * `PersistentGraph`，否则新节点会按抬升后的 z 算出巨大 `stack`，撤销也会把
 * 「谁被点过」当成图结构。
 *
 * Note 钉在 `NOTE_Z_INDEX`，不占 `stack`、不参与提升。它要永远压在顶层边和流程节点下面。
 */
import {
  EDGE_Z_INDEX,
  LAYER_LIFT,
  NODE_Z_STEP,
  NOTE_Z_INDEX,
  PROCESS_Z_BASE,
} from '@mg/worker-flow-core/constants/workflow'
import { stripNestedScopePin } from './nested-scope'
import { isContainerType } from '@mg/worker-flow-core/domain/node-rules'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type {
  PersistentGraph,
  PresentedGraph,
  WorkflowGraph,
  WorkflowNode,
} from '@mg/worker-flow-core/types/workflow'
import { anyReplaced } from '@mg/worker-flow-core/utils/array'

/** 能占持久叠序的节点：顶层流程节点。容器子节点跟父块走，Note 不进叠序。 */
export function isTopLevelNode(node: WorkflowNode) {
  return !node.parentNode && node.data.type !== BlockEnum.Note
}

/**
 * 读持久叠序。优先信 `stack`；没有时从 z 反推，且必须先剥掉 `LAYER_LIFT`。
 * 否则抬升中的节点会被当成「最新一层」，Insert / 粘贴会叠到错误高度。
 */
export function nodeStack(node: WorkflowNode) {
  if (typeof node.stack === 'number') return node.stack
  const z = node.zIndex ?? 0
  const persistent = z >= 0 ? z % LAYER_LIFT : z
  return Math.max(0, Math.floor(persistent / NODE_Z_STEP))
}

/** 新顶层节点落到当前最高 `stack` 之上，所以后插入的组盖住先插入的组。 */
export function nextStack(nodes: WorkflowNode[]) {
  let max = -1
  for (const node of nodes) {
    if (!isTopLevelNode(node)) continue
    max = Math.max(max, nodeStack(node))
  }
  return max + 1
}

/** 给即将入图的节点写好 `stack`。子节点 / Note 明确清掉，避免脏字段进持久态。 */
export function withNextStack(graph: WorkflowGraph, node: WorkflowNode): WorkflowNode {
  if (!isTopLevelNode(node)) return { ...node, stack: undefined }
  return { ...node, stack: nextStack(graph.nodes) }
}

/**
 * 呈现态要抬哪一组。Click 是单个 id；框选是一组 id。
 * 真正抬的是 `liftRootId` 解析后的根，不是被点到的子节点本身。
 */
export type LayerLift = string | readonly string[] | null

function asLiftIds(liftId: LayerLift): readonly string[] {
  if (liftId == null) return []
  return typeof liftId === 'string' ? [liftId] : liftId
}

/**
 * 选中 / 拖拽提升的根。点容器内部的子节点时抬整组，否则后画的兄弟容器会挡住
 * 正在编辑的循环 / 迭代。Note 没有根，点它不能把别的节点抬起来。
 */
export function liftRootId(graph: WorkflowGraph, nodeId: string | null) {
  if (!nodeId) return null
  const node = graph.nodes.find((item) => item.id === nodeId)
  if (!node || node.data.type === BlockEnum.Note) return null
  if (isContainerType(node.data.type)) return node.id
  return node.parentNode ?? node.id
}

export function liftRootIds(graph: WorkflowGraph, liftId: LayerLift) {
  const roots: string[] = []
  const seen = new Set<string>()
  for (const id of asLiftIds(liftId)) {
    const root = liftRootId(graph, id)
    if (!root || seen.has(root)) continue
    seen.add(root)
    roots.push(root)
  }
  return roots
}

type LayerBand = 1 | 2

function layerZ(stack: number, role: 0 | 1, band: 0 | 1 | 2) {
  return PROCESS_Z_BASE + stack * NODE_Z_STEP + role + band * LAYER_LIFT
}

function zBand(z: number): 0 | 1 | 2 {
  if (z >= 2 * LAYER_LIFT) return 2
  if (z >= LAYER_LIFT) return 1
  return 0
}

/** 框选 / Click → band 1；正在拖的根盖上去 → band 2。同一根被拖时以拖为准。 */
function desiredBands(graph: WorkflowGraph, liftId: LayerLift, dragId: string | null) {
  const bands = new Map<string, LayerBand>()
  for (const root of liftRootIds(graph, liftId)) {
    bands.set(root, 1)
  }
  const dragRoot = liftRootId(graph, dragId)
  if (dragRoot) bands.set(dragRoot, 2)
  return bands
}

function projectedBands(graph: WorkflowGraph) {
  const bands = new Map<string, LayerBand>()
  for (const node of graph.nodes) {
    if (node.data.type === BlockEnum.Note) continue
    const band = zBand(node.zIndex ?? 0)
    if (!band) continue
    const root = node.parentNode ?? node.id
    const prev = bands.get(root) ?? 0
    if (band > prev) bands.set(root, band)
  }
  return bands
}

function sameBands(current: Map<string, LayerBand>, desired: Map<string, LayerBand>) {
  if (current.size !== desired.size) return false
  for (const [id, band] of desired) {
    if (current.get(id) !== band) return false
  }
  return true
}

/**
 * 投影已对齐时原样返回同一张图。Vue Flow 靠对象身份跳过重绘；每次 Click
 * 都 new 节点会让 500 节点画布整表重挂。静息态还要求人人都有数字 z，避免
 * 导入后缺字段的图被误判成「已经投影过」。
 */
function canReuseProjection(graph: WorkflowGraph, bands: Map<string, LayerBand>) {
  if (!sameBands(projectedBands(graph), bands)) return false
  if (bands.size) return true
  for (const node of graph.nodes) {
    if (typeof node.zIndex !== 'number') return false
  }
  for (const edge of graph.edges) {
    if (typeof edge.zIndex !== 'number') return false
  }
  return true
}

/**
 * 按当前叠序和提升带重写 z。未改动的节点 / 边保持原引用。
 * 调用方通常走 `presentGraph` / `persistLayers`，不要把带 lift 的结果直接塞进历史。
 */
export function projectLayers(
  graph: WorkflowGraph,
  liftId: LayerLift = null,
  dragId: string | null = null,
): WorkflowGraph {
  const bands = desiredBands(graph, liftId, dragId)
  if (canReuseProjection(graph, bands)) return graph

  const byId = new Map(graph.nodes.map((node) => [node.id, node]))
  const bandOf = (rootId: string | undefined) => (rootId ? (bands.get(rootId) ?? 0) : 0)

  const nodes = graph.nodes.map((node) => {
    if (node.data.type === BlockEnum.Note) {
      if (node.zIndex === NOTE_Z_INDEX && node.stack == null) return node
      return { ...node, stack: undefined, zIndex: NOTE_Z_INDEX }
    }
    if (node.parentNode) {
      const parent = byId.get(node.parentNode)
      // 子节点跟父根的 band，role=1，保证内部图压过容器壳、又低于下一组顶层节点。
      const z = layerZ(parent ? nodeStack(parent) : 0, 1, bandOf(node.parentNode))
      if (node.zIndex === z && node.stack == null) return node
      return { ...node, stack: undefined, zIndex: z }
    }
    const stack = nodeStack(node)
    const z = layerZ(stack, 0, bandOf(node.id))
    if (node.zIndex === z && node.stack === stack) return node
    return { ...node, stack, zIndex: z }
  })

  const edges = graph.edges.map((edge) => {
    const source = byId.get(edge.source)
    if (!source?.parentNode) {
      if (edge.zIndex === EDGE_Z_INDEX) return edge
      return { ...edge, zIndex: EDGE_Z_INDEX }
    }
    // 内部边与子节点同 z，才能画在容器填充之上；跟父根一起抬，避免选中时被外层边盖住。
    const parent = byId.get(source.parentNode)
    const z = layerZ(parent ? nodeStack(parent) : 0, 1, bandOf(source.parentNode))
    if (edge.zIndex === z) return edge
    return { ...edge, zIndex: z }
  })

  const nodesChanged = anyReplaced(graph.nodes, nodes)
  const edgesChanged = anyReplaced(graph.edges, edges)
  if (!nodesChanged && !edgesChanged) return graph
  return {
    ...graph,
    nodes: nodesChanged ? nodes : graph.nodes,
    edges: edgesChanged ? edges : graph.edges,
  }
}

/** 历史 / DSL / `session.apply` 的落盘入口：剥掉提升带，只留 `stack` 与静息 z。 */
export function persistLayers(graph: WorkflowGraph): PersistentGraph {
  return projectLayers(stripNestedScopePin(graph), null) as PersistentGraph
}

/**
 * 画布渲染入口。先 persist 再投影：换选区时必须卸掉上一组的 lift，否则旧 Click
 * 会继续压在新框选上面。`setGraph` 只收这里的 `PresentedGraph`。
 */
export function presentGraph(
  graph: WorkflowGraph,
  liftId: LayerLift = null,
  dragId: string | null = null,
): PresentedGraph {
  const clean = stripNestedScopePin(graph)
  const bands = desiredBands(clean, liftId, dragId)
  if (canReuseProjection(clean, bands)) return clean as PresentedGraph
  return projectLayers(persistLayers(clean), liftId, dragId) as PresentedGraph
}

/**
 * DSL 读入时按现有 z 重编号顶层 `stack`。官方导出往往只有 z、没有 `stack`；
 * 不在这里重建，后续 Insert 的 `nextStack` 会全员挤到 0。
 */
export function assignStacks(nodes: WorkflowNode[]) {
  const tops = nodes
    .map((node, index) => ({ node, index }))
    .filter((item) => isTopLevelNode(item.node))
  const ranked = [...tops].sort((a, b) => {
    const delta = (a.node.zIndex ?? 0) - (b.node.zIndex ?? 0)
    return delta !== 0 ? delta : a.index - b.index
  })
  const stackById = new Map<string, number>()
  ranked.forEach((item, stack) => stackById.set(item.node.id, stack))
  return nodes.map((node) => {
    const stack = stackById.get(node.id)
    if (stack == null) {
      return node.stack == null ? node : { ...node, stack: undefined }
    }
    return node.stack === stack ? node : { ...node, stack }
  })
}

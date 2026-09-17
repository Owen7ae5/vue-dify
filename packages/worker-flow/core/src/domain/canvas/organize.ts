/**
 * 整理布局：本地复刻 Dify ELK 的分层结果，不要换成现成 ELK——间距、出口顺序、
 * 容器先内后外都要对齐官方画布。有环就拆回边继续排，不要报错拒排。
 * Note 不进分层（钉在原地）。根层归一到原点，镜头交给画布 fitView。
 */
import { CONTAINER_PADDING } from '@mg/worker-flow-core/constants/workflow'
import {
  growContainerToFit,
  isInsideContainer,
} from '@mg/worker-flow-core/domain/container/index'
import { geometryChanged, snapshotGraph } from '@mg/worker-flow-core/domain/graph/core'
import { assertPresent, mustGet } from '@mg/worker-flow-core/domain/invariant'
import {
  nodeOccupiedHeight,
  nodeOccupiedWidth,
  type LayoutDirection,
} from '@mg/worker-flow-core/domain/canvas/layout'
import {
  getNodeKind,
  getSourceHandles,
  isContainerType,
  type NodeRules,
} from '@mg/worker-flow-core/domain/node-rules'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type {
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
  XYPosition,
} from '@mg/worker-flow-core/types/workflow'

/** Dify ELK root: nodeNodeBetweenLayers / nodeNode / componentComponent */
const ROOT_LAYER_GAP = 100
const ROOT_NODE_GAP = 80
const ROOT_COMPONENT_GAP = 100
/** Dify ELK child: nodeNodeBetweenLayers / nodeNode */
const CHILD_LAYER_GAP = 80
const CHILD_NODE_GAP = 60

type Gaps = {
  layer: number
  node: number
  component: number
}

type Box = {
  x: number
  y: number
  w: number
  h: number
}

function isNote(node: WorkflowNode, rules?: NodeRules) {
  return getNodeKind(node.data.type, rules) === 'note'
}

function handleOrder(node: WorkflowNode, handleId?: string | null, rules?: NodeRules) {
  const handles = getSourceHandles(node.data, rules)
  if (!handles.length) return 0
  const wanted = handleId ?? handles[0]?.id
  const index = handles.findIndex((item) => item.id === wanted)
  return index === -1 ? handles.length : index
}

function outgoingBySource(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
  rules?: NodeRules,
): Map<string, WorkflowEdge[]> {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const ids = new Set(byId.keys())
  const map = new Map<string, WorkflowEdge[]>()
  for (const edge of edges) {
    if (!ids.has(edge.source) || !ids.has(edge.target)) continue
    if (edge.source === edge.target) continue
    const list = map.get(edge.source)
    if (list) list.push(edge)
    else map.set(edge.source, [edge])
  }
  for (const [sourceId, list] of map) {
    const source = byId.get(sourceId)
    if (!source) continue
    list.sort((a, b) => {
      const order =
        handleOrder(source, a.sourceHandle, rules) - handleOrder(source, b.sourceHandle, rules)
      if (order !== 0) return order
      return a.id.localeCompare(b.id)
    })
  }
  return map
}

function incomingByTarget(outgoing: Map<string, WorkflowEdge[]>) {
  const map = new Map<string, string[]>()
  for (const [source, list] of outgoing) {
    for (const edge of list) {
      const parents = map.get(edge.target)
      if (parents) {
        if (!parents.includes(source)) parents.push(source)
      } else map.set(edge.target, [source])
    }
  }
  return map
}

/** Port-order DFS, matching Dify `buildPortAwareGraph` children order. */
function visitOrder(nodes: WorkflowNode[], outgoing: Map<string, WorkflowEdge[]>) {
  const ids = new Set(nodes.map((node) => node.id))
  const incoming = incomingByTarget(outgoing)
  const visited = new Set<string>()
  const ordered: string[] = []

  const dfs = (id: string) => {
    if (visited.has(id) || !ids.has(id)) return
    visited.add(id)
    ordered.push(id)
    for (const edge of outgoing.get(id) ?? []) dfs(edge.target)
  }

  for (const node of nodes) {
    if (!incoming.has(node.id)) dfs(node.id)
  }
  for (const node of nodes) dfs(node.id)
  return ordered
}

function connectedGroups(ids: string[], outgoing: Map<string, WorkflowEdge[]>) {
  const undirected = new Map<string, string[]>()
  const link = (a: string, b: string) => {
    const list = undirected.get(a)
    if (list) {
      if (!list.includes(b)) list.push(b)
    } else undirected.set(a, [b])
  }
  for (const [source, list] of outgoing) {
    for (const edge of list) {
      link(source, edge.target)
      link(edge.target, source)
    }
  }

  const seen = new Set<string>()
  const groups: string[][] = []
  for (const start of ids) {
    if (seen.has(start)) continue
    const group: string[] = []
    const stack = [start]
    while (stack.length) {
      const id = stack.pop()
      if (!id || seen.has(id)) continue
      seen.add(id)
      group.push(id)
      for (const next of undirected.get(id) ?? []) stack.push(next)
    }
    groups.push(group)
  }
  return groups
}

/** 有环也要能整理。拆回边而不是 throw，否则带环的图点整理会整图不动。 */
function breakCycles(ids: Set<string>, outgoing: Map<string, WorkflowEdge[]>) {
  const dag = new Map<string, string[]>()
  const color = new Map<string, 0 | 1 | 2>()
  const walk = (id: string) => {
    color.set(id, 1)
    const next = dag.get(id) ?? []
    for (const edge of outgoing.get(id) ?? []) {
      if (!ids.has(edge.target)) continue
      const state = color.get(edge.target) ?? 0
      if (state === 1) continue
      if (!next.includes(edge.target)) next.push(edge.target)
      dag.set(id, next)
      if (state === 0) walk(edge.target)
    }
    color.set(id, 2)
  }
  for (const id of ids) {
    if ((color.get(id) ?? 0) === 0) walk(id)
  }
  return dag
}

function assignLayers(ids: string[], dag: Map<string, string[]>) {
  const indegree = new Map<string, number>()
  for (const id of ids) indegree.set(id, 0)
  for (const targets of dag.values()) {
    for (const target of targets) {
      indegree.set(target, (indegree.get(target) ?? 0) + 1)
    }
  }
  const layer = new Map<string, number>()
  const queue = ids.filter((id) => (indegree.get(id) ?? 0) === 0)
  for (const id of queue) layer.set(id, 0)
  let head = 0
  while (head < queue.length) {
    const id = assertPresent(queue[head++], 'BFS 队列项')
    const current = layer.get(id) ?? 0
    for (const target of dag.get(id) ?? []) {
      layer.set(target, Math.max(layer.get(target) ?? 0, current + 1))
      const nextDegree = (indegree.get(target) ?? 1) - 1
      indegree.set(target, nextDegree)
      if (nextDegree === 0) queue.push(target)
    }
  }
  for (const id of ids) {
    if (!layer.has(id)) layer.set(id, 0)
  }
  return layer
}

function median(values: number[]) {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const high = assertPresent(sorted[mid], '中位数上侧样本')
  if (sorted.length % 2) return high
  return (assertPresent(sorted[mid - 1], '中位数下侧样本') + high) / 2
}

function barycenter(neighbors: string[], boxes: Map<string, Box>, axis: 'x' | 'y'): number | null {
  if (!neighbors.length) return null
  return median(
    neighbors.map((item) => {
      const box = mustGet(boxes, item, '邻居的布局盒子')
      return axis === 'x' ? box.x + box.w / 2 : box.y + box.h / 2
    }),
  )
}

function resolveLayerY(
  ordered: string[],
  boxes: Map<string, Box>,
  desired: Map<string, number>,
  gap: number,
) {
  // 用游标持有上一个盒子，而非回头按下标取——省掉两次下标访问，也不必断言其存在
  let prev: Box | null = null
  for (const id of ordered) {
    const box = mustGet(boxes, id, '布局盒子')
    let y = desired.get(id) ?? box.y
    if (prev) y = Math.max(y, prev.y + prev.h + gap)
    box.y = y
    prev = box
  }
}

function resolveLayerX(
  ordered: string[],
  boxes: Map<string, Box>,
  desired: Map<string, number>,
  gap: number,
) {
  let prev: Box | null = null
  for (const id of ordered) {
    const box = mustGet(boxes, id, '布局盒子')
    let x = desired.get(id) ?? box.x
    if (prev) x = Math.max(x, prev.x + prev.w + gap)
    box.x = x
    prev = box
  }
}

function layoutComponent(
  nodes: WorkflowNode[],
  outgoing: Map<string, WorkflowEdge[]>,
  orderIndex: Map<string, number>,
  gaps: Gaps,
  direction: LayoutDirection,
  rules?: NodeRules,
): Map<string, Box> {
  const ids = nodes.map((node) => node.id)
  const idSet = new Set(ids)
  const dag = breakCycles(idSet, outgoing)
  const reverse = new Map<string, string[]>()
  for (const [source, targets] of dag) {
    for (const target of targets) {
      const list = reverse.get(target)
      if (list) list.push(source)
      else reverse.set(target, [source])
    }
  }

  const layerOf = assignLayers(ids, dag)
  const maxLayer = Math.max(0, ...[...layerOf.values()])
  const layers: string[][] = Array.from({ length: maxLayer + 1 }, () => [])
  const ranked = [...ids].sort((a, b) => (orderIndex.get(a) ?? 0) - (orderIndex.get(b) ?? 0))
  for (const id of ranked) {
    assertPresent(layers[layerOf.get(id) ?? 0], '层数组').push(id)
  }

  const size = new Map(
    nodes.map((node) => [
      node.id,
      { w: nodeOccupiedWidth(node, rules), h: nodeOccupiedHeight(node, rules) },
    ]),
  )
  const boxes = new Map<string, Box>()
  for (const node of nodes) {
    const box = mustGet(size, node.id, '节点尺寸')
    boxes.set(node.id, { x: 0, y: 0, w: box.w, h: box.h })
  }

  if (direction === 'vertical') {
    const layerHeight = layers.map((layer) =>
      layer.reduce((max, id) => Math.max(max, mustGet(boxes, id, '布局盒子').h), 0),
    )
    let y = 0
    for (let rank = 0; rank <= maxLayer; rank++) {
      for (const id of layers[rank] ?? []) mustGet(boxes, id, '布局盒子').y = y
      y += (layerHeight[rank] ?? 0) + gaps.layer
    }

    for (const layer of layers) {
      let x = 0
      for (const id of layer) {
        const box = mustGet(boxes, id, '布局盒子')
        box.x = x
        x += box.w + gaps.node
      }
    }

    // 正反各两遍重心法。再少交叉停不住，再多对官方结果几乎无增益。
    for (let pass = 0; pass < 4; pass++) {
      const forward = pass % 2 === 0
      const ranks = forward ? [...layers.keys()] : [...layers.keys()].reverse()
      for (const rank of ranks) {
        const layer = layers[rank] ?? []
        if (!layer.length) continue
        const desired = new Map<string, number>()
        for (const id of layer) {
          const neighbors = forward ? (reverse.get(id) ?? []) : (dag.get(id) ?? [])
          const center = barycenter(neighbors, boxes, 'x')
          const box = mustGet(boxes, id, '布局盒子')
          desired.set(id, center == null ? box.x : center - box.w / 2)
        }
        resolveLayerX(layer, boxes, desired, gaps.node)
      }
    }
  } else {
    const layerWidth = layers.map((layer) =>
      layer.reduce((max, id) => Math.max(max, mustGet(boxes, id, '布局盒子').w), 0),
    )
    let x = 0
    for (let rank = 0; rank <= maxLayer; rank++) {
      for (const id of layers[rank] ?? []) mustGet(boxes, id, '布局盒子').x = x
      x += (layerWidth[rank] ?? 0) + gaps.layer
    }

    for (const layer of layers) {
      let y = 0
      for (const id of layer) {
        const box = mustGet(boxes, id, '布局盒子')
        box.y = y
        y += box.h + gaps.node
      }
    }

    // 正反各两遍重心法。再少交叉停不住，再多对官方结果几乎无增益。
    for (let pass = 0; pass < 4; pass++) {
      const forward = pass % 2 === 0
      const ranks = forward ? [...layers.keys()] : [...layers.keys()].reverse()
      for (const rank of ranks) {
        const layer = layers[rank] ?? []
        if (!layer.length) continue
        const desired = new Map<string, number>()
        for (const id of layer) {
          const neighbors = forward ? (reverse.get(id) ?? []) : (dag.get(id) ?? [])
          const center = barycenter(neighbors, boxes, 'y')
          const box = mustGet(boxes, id, '布局盒子')
          desired.set(id, center == null ? box.y : center - box.h / 2)
        }
        resolveLayerY(layer, boxes, desired, gaps.node)
      }
    }
  }

  let minX = Infinity
  let minY = Infinity
  for (const box of boxes.values()) {
    minX = Math.min(minX, box.x)
    minY = Math.min(minY, box.y)
  }
  if (!Number.isFinite(minX)) return boxes
  for (const box of boxes.values()) {
    box.x = Math.round(box.x - minX)
    box.y = Math.round(box.y - minY)
  }
  return boxes
}

function layoutLayered(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
  gaps: Gaps,
  direction: LayoutDirection,
  rules?: NodeRules,
): Map<string, Box> {
  const result = new Map<string, Box>()
  if (!nodes.length) return result

  const outgoing = outgoingBySource(nodes, edges, rules)
  const ordered = visitOrder(nodes, outgoing)
  const orderIndex = new Map(ordered.map((id, index) => [id, index]))
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const groups = connectedGroups(ordered, outgoing)

  let offset = 0
  for (const group of groups) {
    const members = group
      .map((id) => byId.get(id))
      .filter((node): node is WorkflowNode => Boolean(node))
      .sort((a, b) => (orderIndex.get(a.id) ?? 0) - (orderIndex.get(b.id) ?? 0))
    const placed = layoutComponent(members, outgoing, orderIndex, gaps, direction, rules)

    if (direction === 'vertical') {
      let width = 0
      for (const [id, box] of placed) {
        result.set(id, { ...box, x: box.x + offset })
        width = Math.max(width, box.x + box.w)
      }
      offset += width + gaps.component
    } else {
      let height = 0
      for (const [id, box] of placed) {
        result.set(id, { ...box, y: box.y + offset })
        height = Math.max(height, box.y + box.h)
      }
      offset += height + gaps.component
    }
  }
  return result
}

function nestDepth(nodes: WorkflowNode[], node: WorkflowNode) {
  let depth = 0
  let parentId = node.parentNode
  const byId = new Map(nodes.map((item) => [item.id, item]))
  const seen = new Set<string>()
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId)
    depth += 1
    parentId = byId.get(parentId)?.parentNode
  }
  return depth
}

function shiftBoxes(boxes: Map<string, Box>, origin: XYPosition) {
  let minX = Infinity
  let minY = Infinity
  for (const box of boxes.values()) {
    minX = Math.min(minX, box.x)
    minY = Math.min(minY, box.y)
  }
  if (!Number.isFinite(minX)) return boxes
  const dx = origin.x - minX
  const dy = origin.y - minY
  if (dx === 0 && dy === 0) return boxes
  for (const box of boxes.values()) {
    box.x = Math.round(box.x + dx)
    box.y = Math.round(box.y + dy)
  }
  return boxes
}

function layoutChildren(
  graph: WorkflowGraph,
  parent: WorkflowNode,
  positions: Map<string, XYPosition>,
  sizes: Map<string, { w: number; h: number }>,
  resized: Set<string>,
  direction: LayoutDirection,
  rules?: NodeRules,
) {
  const children = graph.nodes.filter(
    (node) => node.parentNode === parent.id && !isNote(node, rules),
  )
  if (!children.length) return

  const laid = layoutLayered(
    children.map((node) => withMeasuredSize(node, positions, sizes, rules)),
    graph.edges,
    { layer: CHILD_LAYER_GAP, node: CHILD_NODE_GAP, component: CHILD_NODE_GAP },
    direction,
    rules,
  )
  // Keep every child inside the frame: pin the bounding box, not the start node.
  // Start/loop-end pinning lets taller barycenter-aligned siblings overflow.
  shiftBoxes(laid, {
    x: CONTAINER_PADDING.left,
    y: CONTAINER_PADDING.top,
  })
  for (const [id, box] of laid) {
    positions.set(id, { x: box.x, y: box.y })
    sizes.set(id, { w: box.w, h: box.h })
  }

  const grown = growContainerToFit(
    withMeasuredSize(parent, positions, sizes, rules),
    children.map((node) => {
      const size = mustGet(sizes, node.id, '子节点尺寸')
      return {
        position: positions.get(node.id) ?? node.position,
        width: size.w,
        height: size.h,
        data: node.data,
      }
    }),
    rules,
  )
  sizes.set(parent.id, {
    w: grown.width ?? nodeOccupiedWidth(parent, rules),
    h: grown.height ?? nodeOccupiedHeight(parent, rules),
  })
  resized.add(parent.id)
}

function withMeasuredSize(
  node: WorkflowNode,
  positions: Map<string, XYPosition>,
  sizes: Map<string, { w: number; h: number }>,
  rules?: NodeRules,
): WorkflowNode {
  const size = sizes.get(node.id)
  const position = positions.get(node.id) ?? node.position
  return {
    ...node,
    position,
    width: size?.w ?? nodeOccupiedWidth(node, rules),
    height: size?.h ?? nodeOccupiedHeight(node, rules),
  }
}

function rootNodes(graph: WorkflowGraph, rules?: NodeRules) {
  return graph.nodes.filter((node) => !isInsideContainer(node) && !isNote(node, rules))
}

/** Start block, otherwise the leftmost-top root after organize. */
export function organizeFocusNodeId(graph: WorkflowGraph) {
  const roots = rootNodes(graph)
  const start = roots.find((node) => node.data.type === BlockEnum.Start)
  if (start) return start.id
  let focus: WorkflowNode | null = null
  for (const node of roots) {
    if (
      !focus ||
      node.position.x < focus.position.x ||
      (node.position.x === focus.position.x && node.position.y < focus.position.y)
    ) {
      focus = node
    }
  }
  return focus?.id ?? null
}

/**
 * Left-to-right layered organize, following Dify's ELK organize-layout:
 * port-ordered DFS, nested containers first, notes left in place.
 */
export function organizeLayout(
  graph: WorkflowGraph,
  direction: LayoutDirection = 'horizontal',
  rules?: NodeRules,
): WorkflowGraph {
  if (!graph.nodes.length) return graph

  const positions = new Map(graph.nodes.map((node) => [node.id, { ...node.position }]))
  const sizes = new Map(
    graph.nodes.map((node) => [
      node.id,
      { w: nodeOccupiedWidth(node, rules), h: nodeOccupiedHeight(node, rules) },
    ]),
  )

  const resized = new Set<string>()
  const containers = graph.nodes
    .filter((node) => isContainerType(node.data.type, rules))
    .sort((a, b) => nestDepth(graph.nodes, b) - nestDepth(graph.nodes, a))
  for (const container of containers) {
    layoutChildren(graph, container, positions, sizes, resized, direction, rules)
  }

  const roots = rootNodes(graph, rules)
  if (roots.length) {
    const laid = layoutLayered(
      roots.map((node) => withMeasuredSize(node, positions, sizes, rules)),
      graph.edges.filter((edge) => {
        const source = roots.some((node) => node.id === edge.source)
        const target = roots.some((node) => node.id === edge.target)
        return source && target
      }),
      {
        layer: ROOT_LAYER_GAP,
        node: ROOT_NODE_GAP,
        component: ROOT_COMPONENT_GAP,
      },
      direction,
      rules,
    )
    // 归一到原点；不钉 START_INITIAL_POSITION——整理完由画布 fitView 适配视口。
    shiftBoxes(laid, { x: 0, y: 0 })
    for (const [id, box] of laid) {
      positions.set(id, { x: box.x, y: box.y })
      sizes.set(id, { w: box.w, h: box.h })
    }
  }

  const nodes = graph.nodes.map((node) => {
    const position = positions.get(node.id) ?? node.position
    const size = resized.has(node.id) ? sizes.get(node.id) : undefined
    const width = size?.w ?? node.width
    const height = size?.h ?? node.height
    const samePosition = position.x === node.position.x && position.y === node.position.y
    const sameSize = width === node.width && height === node.height
    if (samePosition && sameSize) return node
    const next: WorkflowNode = samePosition ? node : { ...node, position }
    if (sameSize) return next
    return {
      ...next,
      width,
      height,
      style: {
        ...next.style,
        width: `${width}px`,
        height: `${height}px`,
      },
    }
  })

  const next = { ...snapshotGraph(graph), nodes }
  return geometryChanged(graph, next) ? next : graph
}

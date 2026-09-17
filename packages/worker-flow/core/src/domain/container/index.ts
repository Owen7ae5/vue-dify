/**
 * 容器结构。Loop 有终点、Iteration 没有；隶属旗标由父块 type + id 现算，
 * 不要抄兄弟节点上的旧 `isInLoop`。子节点坐标相对父盒，`expandParent` 必须关，
 * 否则 vue-flow 会在拖子节点时把父盒撑飞。
 */
import {
  ANCHOR_SIZE,
  CONTAINER_BODY_BORDER,
  CONTAINER_BORDER,
  CONTAINER_CHILD_EXTENT,
  CONTAINER_FRAME,
  CONTAINER_HEADER_HEIGHT,
  CONTAINER_HEIGHT,
  CONTAINER_MIN_HEIGHT,
  CONTAINER_MIN_WIDTH,
  CONTAINER_PADDING,
  CONTAINER_WIDTH,
  CUSTOM_EDGE,
  CUSTOM_NODE,
  NODE_HEIGHT,
  NODE_WIDTH,
  X_OFFSET,
} from '@mg/worker-flow-core/constants/workflow'
import { nodeOccupiedHeight, nodeOccupiedWidth } from '@mg/worker-flow-core/domain/canvas/layout'
import {
  getDefaultNodeData,
  isAnchorType,
  isContainerType,
  isProtectedType,
  type ContainerBlock,
  type NodeRules,
} from '@mg/worker-flow-core/domain/node-rules'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type {
  CommonEdgeType,
  CommonNodeType,
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
  XYPosition,
} from '@mg/worker-flow-core/types/workflow'
import { createEdgeId } from '@mg/worker-flow-core/utils/id'

/** 事实来源是 `parentNode`，不是 data 上的隶属旗标。 */
export function isInsideContainer(node: WorkflowNode) {
  return Boolean(node.parentNode)
}

export type ContainerMembership = Pick<
  CommonNodeType,
  'isInIteration' | 'isInLoop' | 'iteration_id' | 'loop_id'
>

export type EdgeContainerFlags = Pick<CommonEdgeType, 'isInIteration' | 'isInLoop'>

/** 子节点隶属旗标。事实来源是父块 type + id，不是抄兄弟节点上的旧值。 */
export function containerMembershipForParent(
  parent: Pick<WorkflowNode, 'id' | 'data'> | null | undefined,
  rules?: NodeRules,
): ContainerMembership {
  if (!parent || !isContainerType(parent.data.type, rules)) {
    return {
      isInIteration: false,
      isInLoop: false,
      iteration_id: undefined,
      loop_id: undefined,
    }
  }
  const isLoop = parent.data.type === BlockEnum.Loop
  return {
    isInIteration: !isLoop,
    isInLoop: isLoop,
    iteration_id: isLoop ? undefined : parent.id,
    loop_id: isLoop ? parent.id : undefined,
  }
}

export function containerMembershipInGraph(
  nodes: readonly WorkflowNode[],
  parentId: string | undefined,
  rules?: NodeRules,
): ContainerMembership {
  if (!parentId) return containerMembershipForParent(null, rules)
  return containerMembershipForParent(
    nodes.find((node) => node.id === parentId),
    rules,
  )
}

export function edgeContainerFlags(
  source?: Pick<WorkflowNode, 'data'> | null,
  target?: Pick<WorkflowNode, 'data'> | null,
): EdgeContainerFlags {
  return {
    isInIteration: Boolean(source?.data.isInIteration || target?.data.isInIteration),
    isInLoop: Boolean(source?.data.isInLoop || target?.data.isInLoop),
  }
}

/** Visible inner-canvas offset from the node origin. Must match CONTAINER_PADDING. */
export function containerInnerInset() {
  return {
    top: CONTAINER_BORDER + CONTAINER_FRAME + CONTAINER_HEADER_HEIGHT + CONTAINER_BODY_BORDER,
    right: CONTAINER_BORDER + CONTAINER_FRAME + CONTAINER_BODY_BORDER,
    bottom: CONTAINER_BORDER + CONTAINER_FRAME + CONTAINER_BODY_BORDER,
    left: CONTAINER_BORDER + CONTAINER_FRAME + CONTAINER_BODY_BORDER,
  }
}

/** 挂进父盒：清掉自己的 `stack`，关掉 `expandParent`。 */
export function nestInside(parentId: string, node: WorkflowNode): WorkflowNode {
  return {
    ...node,
    parentNode: parentId,
    extent: CONTAINER_CHILD_EXTENT,
    expandParent: false,
    stack: undefined,
  }
}

/** after / on-edge 插入时跟源节点同一父级，否则会落到容器外却带着旧旗标。 */
export function inheritContainer(
  source: WorkflowNode,
  node: WorkflowNode,
  nodes: readonly WorkflowNode[],
  rules?: NodeRules,
): WorkflowNode {
  if (!source.parentNode) return node
  return nestInside(source.parentNode, {
    ...node,
    data: {
      ...node.data,
      ...containerMembershipInGraph(nodes, source.parentNode, rules),
    },
  })
}

/**
 * 新建容器整包。Loop 必须同时带 Start / End 和内部边；Iteration 只有 Start。
 * 锚点 position 用容器内边距，不要用顶层坐标。
 */
export function createContainerBundle(
  input: {
    type: ContainerBlock
    position: XYPosition
    nodeId: string
    startId: string
    endId?: string
    stack?: number
  },
  rules?: NodeRules,
): { parent: WorkflowNode; children: WorkflowNode[]; innerEdges: WorkflowEdge[] } {
  const isLoop = input.type === BlockEnum.Loop
  const startType = isLoop ? BlockEnum.LoopStart : BlockEnum.IterationStart
  const stack = input.stack ?? 0
  const parentData = {
    ...getDefaultNodeData(input.type, rules),
    start_node_id: input.startId,
  } as CommonNodeType

  const parent: WorkflowNode = {
    id: input.nodeId,
    type: CUSTOM_NODE,
    position: input.position,
    width: CONTAINER_WIDTH,
    height: CONTAINER_HEIGHT,
    stack,
    style: { width: `${CONTAINER_WIDTH}px`, height: `${CONTAINER_HEIGHT}px` },
    data: parentData,
  }

  const start: WorkflowNode = {
    id: input.startId,
    type: CUSTOM_NODE,
    position: { x: CONTAINER_PADDING.left, y: CONTAINER_PADDING.top },
    parentNode: parent.id,
    extent: CONTAINER_CHILD_EXTENT,
    expandParent: false,
    width: ANCHOR_SIZE,
    height: ANCHOR_SIZE,
    data: {
      ...getDefaultNodeData(startType, rules),
      ...containerMembershipForParent(parent, rules),
    },
  }

  const children = [start]
  const innerEdges: WorkflowEdge[] = []

  if (isLoop && input.endId) {
    const end: WorkflowNode = {
      id: input.endId,
      type: CUSTOM_NODE,
      position: {
        x: CONTAINER_WIDTH - CONTAINER_PADDING.right - ANCHOR_SIZE,
        y: CONTAINER_PADDING.top,
      },
      parentNode: parent.id,
      extent: CONTAINER_CHILD_EXTENT,
      expandParent: false,
      width: ANCHOR_SIZE,
      height: ANCHOR_SIZE,
      data: {
        ...getDefaultNodeData(BlockEnum.LoopEnd, rules),
        ...containerMembershipForParent(parent, rules),
      },
    }
    children.push(end)
    innerEdges.push({
      id: createEdgeId(start.id, 'source', end.id, 'target'),
      type: CUSTOM_EDGE,
      source: start.id,
      sourceHandle: 'source',
      target: end.id,
      targetHandle: 'target',
      data: {
        sourceType: BlockEnum.LoopStart,
        targetType: BlockEnum.LoopEnd,
        ...edgeContainerFlags(start, end),
      },
    })
  }

  return { parent, children, innerEdges }
}

export function nextInnerPosition(source: WorkflowNode): XYPosition {
  return {
    x: source.position.x + (source.width ?? NODE_WIDTH) + X_OFFSET,
    y: source.position.y,
  }
}

export type NodeBox = {
  position: XYPosition
  width?: number
  height?: number
  dimensions?: { width?: number; height?: number }
  data?: CommonNodeType
}

function nodeBoxSize(node: NodeBox, rules?: NodeRules) {
  const width = node.dimensions?.width || node.width
  const height = node.dimensions?.height || node.height
  if (node.data) {
    const layoutNode = { ...node, width, height, data: node.data } as WorkflowNode
    return {
      width: nodeOccupiedWidth(layoutNode, rules),
      height: nodeOccupiedHeight(layoutNode, rules),
    }
  }
  return {
    width: width || NODE_WIDTH,
    height: height || NODE_HEIGHT,
  }
}

export function containerContentSize(children: NodeBox[], rules?: NodeRules) {
  if (!children.length) {
    return { width: CONTAINER_MIN_WIDTH, height: CONTAINER_MIN_HEIGHT }
  }
  let maxRight = 0
  let maxBottom = 0
  for (const child of children) {
    const size = nodeBoxSize(child, rules)
    maxRight = Math.max(maxRight, child.position.x + size.width)
    maxBottom = Math.max(maxBottom, child.position.y + size.height)
  }
  return {
    width: Math.max(CONTAINER_MIN_WIDTH, maxRight + CONTAINER_PADDING.right),
    height: Math.max(CONTAINER_MIN_HEIGHT, maxBottom + CONTAINER_PADDING.bottom),
  }
}

export function minContainerSize(
  children: NodeBox[],
  current?: { width: number; height: number },
  rules?: NodeRules,
) {
  const content = containerContentSize(children, rules)
  if (!current?.width || !current.height) return content
  const scale = Math.max(content.width / current.width, content.height / current.height)
  return {
    width: current.width * scale,
    height: current.height * scale,
  }
}

export function nodeFitsInContainer(
  parent: { width?: number; height?: number },
  child: NodeBox,
  rules?: NodeRules,
) {
  const size = nodeBoxSize(child, rules)
  return (
    child.position.x + 0.5 >= CONTAINER_PADDING.left &&
    child.position.y + 0.5 >= CONTAINER_PADDING.top &&
    child.position.x + size.width + CONTAINER_PADDING.right <= (parent.width ?? 0) + 0.5 &&
    child.position.y + size.height + CONTAINER_PADDING.bottom <= (parent.height ?? 0) + 0.5
  )
}

export function growContainerToFit(
  parent: WorkflowNode,
  children: NodeBox[],
  rules?: NodeRules,
): WorkflowNode {
  const content = containerContentSize(children, rules)
  const width = Math.max(parent.width ?? 0, content.width)
  const height = Math.max(parent.height ?? 0, content.height)
  if (width === (parent.width ?? 0) && height === (parent.height ?? 0)) return parent
  return {
    ...parent,
    width,
    height,
    style: {
      ...parent.style,
      width: `${width}px`,
      height: `${height}px`,
    },
  }
}

/** 按子节点包围盒撑开容器。只变大不变小，避免用户拖大的壳被 Insert 缩回去。 */
export function fitContainerInGraph(
  graph: WorkflowGraph,
  parentId: string,
  rules?: NodeRules,
): WorkflowGraph {
  const parent = graph.nodes.find((node) => node.id === parentId)
  if (!parent || !isContainerType(parent.data.type, rules)) return graph
  const next = growContainerToFit(
    parent,
    graph.nodes.filter((node) => node.parentNode === parentId),
    rules,
  )
  if (next === parent) return graph
  return {
    ...graph,
    nodes: graph.nodes.map((node) => (node.id === parentId ? next : node)),
  }
}

export function fitParentContainer(
  graph: WorkflowGraph,
  nodeId: string,
  rules?: NodeRules,
): WorkflowGraph {
  const node = graph.nodes.find((item) => item.id === nodeId)
  if (!node?.parentNode) return graph
  return fitContainerInGraph(graph, node.parentNode, rules)
}

/** 缩小不能小于内容包围盒，否则子节点会被 extent 夹到重叠。 */
export function canResizeContainer(
  children: NodeBox[],
  next: { width: number; height: number },
  rules?: NodeRules,
) {
  const content = containerContentSize(children, rules)
  return next.width + 0.5 >= content.width && next.height + 0.5 >= content.height
}

export function scaleContainerSize(
  start: { width: number; height: number },
  delta: { x: number; y: number },
  min: { width: number; height: number },
) {
  return {
    width: Math.max(min.width, start.width + delta.x),
    height: Math.max(min.height, start.height + delta.y),
  }
}

/** Start / 锚点受保护。Note 可删可复制，但不能「更改节点」成流程块。 */
export function canDeleteNode(node: WorkflowNode, rules?: NodeRules) {
  return !isProtectedType(node.data.type, rules)
}

export function canDuplicateNode(node: WorkflowNode, rules?: NodeRules) {
  return canDeleteNode(node, rules)
}

export function canChangeNode(node: WorkflowNode, rules?: NodeRules) {
  return canDuplicateNode(node, rules) && node.data.type !== BlockEnum.Note
}

/** 选中容器时把内部子孙一并带上（含锚点）。 */
export function withDescendantIds(
  nodes: readonly WorkflowNode[],
  ids: Iterable<string>,
): Set<string> {
  const wanted = new Set(ids)
  let added = true
  while (added) {
    added = false
    for (const node of nodes) {
      if (!node.parentNode || wanted.has(node.id) || !wanted.has(node.parentNode)) continue
      wanted.add(node.id)
      added = true
    }
  }
  return wanted
}

/** Start 永不粘贴。锚点只有父容器也在 clip 里才跟过去，避免孤儿 LoopEnd。 */
export function canPasteCopiedNode(
  node: WorkflowNode,
  clipIds: ReadonlySet<string>,
  rules?: NodeRules,
) {
  if (node.data.type === BlockEnum.Start) return false
  if (isAnchorType(node.data.type, rules)) {
    return Boolean(node.parentNode && clipIds.has(node.parentNode))
  }
  return true
}

export function containerStartNodeId(data: CommonNodeType): string | undefined {
  if (data.type !== BlockEnum.Iteration && data.type !== BlockEnum.Loop) return undefined
  return typeof data.start_node_id === 'string' ? data.start_node_id : undefined
}

/** 容器改成普通节点时剥掉内部图，根自己留下。 */
export function withoutDescendants(graph: WorkflowGraph, rootId: string): WorkflowGraph {
  const removed = withDescendantIds(graph.nodes, [rootId])
  removed.delete(rootId)
  if (!removed.size) return graph
  return {
    ...graph,
    nodes: graph.nodes.filter((node) => !removed.has(node.id)),
    edges: graph.edges.filter((edge) => !removed.has(edge.source) && !removed.has(edge.target)),
  }
}

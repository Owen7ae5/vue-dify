/**
 * 改图：Insert / 删除 / 单节点粘贴。算完必须 `persistLayers`，调用方再 `session.apply()`。
 *
 * Insert 只有 `after` / `before` / `on-edge` / `on-pane` / `replace`。容器入图必须带
 * `startId`（Loop 还要 `endId`），否则 `prepareInsert` 直接拒绝——锚点不能事后补。
 * `before` 要求目标 handle 还没有入边，避免把已有链路截成「两个入口」。
 */
import {
  CONTAINER_CHILD_EXTENT,
  CUSTOM_EDGE,
  CUSTOM_NODE,
} from '@mg/worker-flow-core/constants/workflow'
import {
  findFreePosition,
  findFreePositionBefore,
  insertedNodeSize,
  layoutForEdgeInsert,
  nodeOccupiedHeight,
  nodeOccupiedWidth,
} from '@mg/worker-flow-core/domain/canvas/layout'
import {
  containerMembershipInGraph,
  createContainerBundle,
  edgeContainerFlags,
  fitContainerInGraph,
  fitParentContainer,
  inheritContainer,
  isInsideContainer,
  withoutDescendants,
} from '@mg/worker-flow-core/domain/container/index'
import type { EdgeContainerFlags } from '@mg/worker-flow-core/domain/container/index'
import {
  persistLayers,
  nextStack,
  withNextStack,
} from '@mg/worker-flow-core/domain/canvas/layers'
import { copyNodes, pasteNodes } from '@mg/worker-flow-core/domain/graph/clipboard'
import {
  getAvailableNextBlocks,
  getAvailablePrevBlocks,
  getDefaultNodeData,
  getInsertableBlocks,
  getPaletteBlocks,
  getSourceHandles,
  isContainerType,
  isProtectedType,
  isStartType,
  type NodeRules,
} from '@mg/worker-flow-core/domain/node-rules'
import { cloneData, findNode, snapshotGraph } from '@mg/worker-flow-core/domain/graph/core'
import { hasIncomingEdge } from '@mg/worker-flow-core/domain/graph/connect'
import type {
  AddNodeAfterInput,
  AddNodeBeforeInput,
  InsertNodeInput,
  InsertNodeOnEdgeInput,
} from '@mg/worker-flow-core/domain/graph/types'
import { AppMode, BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type {
  CommonNodeType,
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
} from '@mg/worker-flow-core/types/workflow'
import { createEdgeId } from '@mg/worker-flow-core/utils/id'
import { scrubDeletedRefs } from '@mg/worker-flow-core/domain/variable/cleanup'

type InsertLink = {
  nodeId: string
  handle: string
  type: BlockEnum
}

type PreparedInsert = {
  graph: WorkflowGraph
  type: BlockEnum
  nodeId: string
  startId?: string
  endId?: string
  position: { x: number; y: number }
  inheritFrom?: WorkflowNode
  incoming?: InsertLink
  outgoing?: InsertLink
  dropEdgeId?: string
}

function blockContext(node: WorkflowNode, mode?: AppMode) {
  return {
    insideContainer: isInsideContainer(node),
    mode: mode ?? AppMode.Workflow,
  }
}

function sourceHandleOf(node: WorkflowNode, requested?: string, rules?: NodeRules) {
  const handles = getSourceHandles(node.data, rules)
  if (requested && handles.some((item) => item.id === requested)) return requested
  return handles[0]?.id ?? 'source'
}

/** 按 placement 校验规则并算坐标。`replace` 不走这里，见 `insertNode`。 */
function prepareInsert(
  graph: WorkflowGraph,
  input: InsertNodeInput,
  rules?: NodeRules,
): PreparedInsert | null {
  if (input.at === 'after') {
    const source = findNode(graph, input.sourceId)
    if (!source) return null
    if (
      !getAvailableNextBlocks(source.data.type, blockContext(source, input.mode), rules).includes(
        input.type,
      )
    ) {
      return null
    }
    if (isContainerType(input.type, rules) && !input.startId) return null
    const handle = sourceHandleOf(source, input.sourceHandle, rules)
    return {
      graph,
      type: input.type,
      nodeId: input.nodeId,
      startId: input.startId,
      endId: input.endId,
      position: findFreePosition(
        graph,
        source,
        insertedNodeSize(input.type, rules),
        handle,
        'horizontal',
        rules,
      ),
      inheritFrom: source,
      incoming: { nodeId: source.id, handle, type: source.data.type },
    }
  }

  if (input.at === 'before') {
    const target = findNode(graph, input.targetId)
    const targetHandle = input.targetHandle ?? 'target'
    if (!target || hasIncomingEdge(graph, target.id, targetHandle)) return null
    if (
      !getAvailablePrevBlocks(target.data.type, blockContext(target, input.mode), rules).includes(
        input.type,
      )
    ) {
      return null
    }
    if (isContainerType(input.type, rules) && !input.startId) return null
    return {
      graph,
      type: input.type,
      nodeId: input.nodeId,
      startId: input.startId,
      endId: input.endId,
      position: findFreePositionBefore(
        graph,
        target,
        insertedNodeSize(input.type, rules),
        'horizontal',
        rules,
      ),
      inheritFrom: target,
      outgoing: {
        nodeId: target.id,
        handle: targetHandle,
        type: target.data.type,
      },
    }
  }

  if (input.at === 'on-pane') {
    const mode = input.mode ?? AppMode.Workflow
    if (input.type !== BlockEnum.Note && !getPaletteBlocks(mode, rules).includes(input.type)) {
      return null
    }
    if (
      isStartType(input.type, rules) &&
      graph.nodes.some((item) => isStartType(item.data.type, rules))
    ) {
      return null
    }
    if (isContainerType(input.type, rules) && !input.startId) return null
    return {
      graph,
      type: input.type,
      nodeId: input.nodeId,
      startId: input.startId,
      endId: input.endId,
      position: input.position,
    }
  }

  if (input.at === 'replace') return null // 改 type，不是落新节点

  const edge = graph.edges.find((item) => item.id === input.edgeId)
  if (!edge) return null
  const source = findNode(graph, edge.source)
  const target = findNode(graph, edge.target)
  if (!source || !target) return null
  if (
    !getInsertableBlocks(
      source.data.type,
      target.data.type,
      blockContext(source, input.mode),
      rules,
    ).includes(input.type)
  ) {
    return null
  }
  if (isContainerType(input.type, rules) && !input.startId) return null
  const laidOut = layoutForEdgeInsert(
    graph,
    source,
    target,
    insertedNodeSize(input.type, rules),
    'horizontal',
    rules,
  )
  return {
    graph: laidOut.graph,
    type: input.type,
    nodeId: input.nodeId,
    startId: input.startId,
    endId: input.endId,
    position: laidOut.position,
    inheritFrom: source,
    incoming: {
      nodeId: source.id,
      handle: edge.sourceHandle ?? 'source',
      type: source.data.type,
    },
    outgoing: {
      nodeId: target.id,
      handle: edge.targetHandle ?? 'target',
      type: target.data.type,
    },
    dropEdgeId: edge.id,
  }
}

function linkEdge(
  sourceId: string,
  sourceHandle: string,
  targetId: string,
  targetHandle: string,
  sourceType: BlockEnum,
  targetType: BlockEnum,
  flags?: EdgeContainerFlags,
): WorkflowEdge {
  return {
    id: createEdgeId(sourceId, sourceHandle, targetId, targetHandle),
    type: CUSTOM_EDGE,
    source: sourceId,
    sourceHandle,
    target: targetId,
    targetHandle,
    data: {
      sourceType,
      targetType,
      ...flags,
    },
  }
}

/** 落节点、接线、撑开父容器，最后 `persistLayers`。带 lift 的图不能当返回值。 */
function commitInsert(
  prepared: PreparedInsert,
  rules?: NodeRules,
): {
  graph: WorkflowGraph
  nodeId: string
} {
  const size = insertedNodeSize(prepared.type, rules)
  let inserted: WorkflowNode
  let extraNodes: WorkflowNode[] = []
  let innerEdges: WorkflowEdge[] = []

  if (isContainerType(prepared.type, rules) && prepared.startId) {
    const bundle = createContainerBundle(
      {
        type: prepared.type,
        position: prepared.position,
        nodeId: prepared.nodeId,
        startId: prepared.startId,
        endId: prepared.endId,
        stack: nextStack(prepared.graph.nodes),
      },
      rules,
    )
    inserted = bundle.parent
    extraNodes = bundle.children
    innerEdges = bundle.innerEdges
  } else {
    const base = {
      id: prepared.nodeId,
      type: CUSTOM_NODE,
      position: prepared.position,
      width: size.width,
      height: size.height,
      data: getDefaultNodeData(prepared.type, rules),
    }
    inserted = withNextStack(
      prepared.graph,
      prepared.inheritFrom
        ? inheritContainer(prepared.inheritFrom, base, prepared.graph.nodes, rules)
        : base,
    )
  }

  const outHandle = getSourceHandles(inserted.data, rules)[0]?.id ?? 'source'
  const links: WorkflowEdge[] = []
  if (prepared.incoming) {
    const incoming = findNode(prepared.graph, prepared.incoming.nodeId)
    links.push(
      linkEdge(
        prepared.incoming.nodeId,
        prepared.incoming.handle,
        inserted.id,
        'target',
        prepared.incoming.type,
        prepared.type,
        edgeContainerFlags(incoming, inserted),
      ),
    )
  }
  if (prepared.outgoing) {
    const outgoing = findNode(prepared.graph, prepared.outgoing.nodeId)
    links.push(
      linkEdge(
        inserted.id,
        outHandle,
        prepared.outgoing.nodeId,
        prepared.outgoing.handle,
        prepared.type,
        prepared.outgoing.type,
        edgeContainerFlags(inserted, outgoing),
      ),
    )
  }

  const added = {
    ...snapshotGraph(prepared.graph),
    nodes: [...prepared.graph.nodes, inserted, ...extraNodes],
    edges: [
      ...prepared.graph.edges.filter((item) => item.id !== prepared.dropEdgeId),
      ...links,
      ...innerEdges,
    ],
  }
  const parentId = inserted.parentNode ?? prepared.inheritFrom?.parentNode
  return {
    nodeId: inserted.id,
    graph: persistLayers(parentId ? fitContainerInGraph(added, parentId, rules) : added),
  }
}

/**
 * 改已有节点 type。Start / 锚点受保护；不能改成容器或 Note（结构不同，不是换皮肤）。
 * 容器改成普通节点会 `withoutDescendants`，内部图一起丢掉。
 * 旧 `sourceHandle` 不在新类型上就落到第一个出口；新类型没有出口则丢掉出边。
 */
export function changeNodeType(
  graph: WorkflowGraph,
  nodeId: string,
  type: BlockEnum,
  mode: AppMode = AppMode.Workflow,
  rules?: NodeRules,
): WorkflowGraph {
  const node = findNode(graph, nodeId)
  if (!node || isProtectedType(node.data.type, rules)) return graph
  if (isContainerType(type, rules) || type === BlockEnum.Note) return graph
  if (!getAvailableNextBlocks(BlockEnum.Start, { mode }, rules).includes(type)) return graph

  const working = isContainerType(node.data.type, rules) ? withoutDescendants(graph, nodeId) : graph
  const data = {
    ...getDefaultNodeData(type, rules),
    ...containerMembershipInGraph(working.nodes, node.parentNode, rules),
  } as CommonNodeType
  const handles = getSourceHandles(data, rules)
  const fallback = handles[0]?.id

  return fitParentContainer(
    {
      ...snapshotGraph(working),
      nodes: working.nodes.map((item) => (item.id === nodeId ? { ...item, data } : item)),
      edges: working.edges.flatMap((edge) => {
        if (edge.source !== nodeId && edge.target !== nodeId) return [edge]
        if (edge.source === nodeId && !fallback) return []
        const sourceHandle =
          edge.source === nodeId && !handles.some((item) => item.id === edge.sourceHandle)
            ? fallback
            : edge.sourceHandle
        const next: WorkflowEdge = {
          ...edge,
          sourceHandle,
          data: {
            ...edge.data,
            sourceType: edge.source === nodeId ? type : edge.data.sourceType,
            targetType: edge.target === nodeId ? type : edge.data.targetType,
          },
        }
        return [next]
      }),
    },
    nodeId,
    rules,
  )
}

/**
 * 占位节点升级（StartPlaceholder → Start、DataSourceEmpty → DataSource）。
 * 不走 palette / protected 限制，并保留调用方传入的业务字段。
 */
export function promoteNodeType(
  graph: WorkflowGraph,
  nodeId: string,
  type: BlockEnum,
  keep: Record<string, unknown> = {},
  rules?: NodeRules,
): WorkflowGraph {
  const node = findNode(graph, nodeId)
  if (!node) return graph
  const data = {
    ...getDefaultNodeData(type, rules),
    ...keep,
    type,
    ...containerMembershipInGraph(graph.nodes, node.parentNode, rules),
  } as CommonNodeType
  return {
    ...snapshotGraph(graph),
    nodes: graph.nodes.map((item) => (item.id === nodeId ? { ...item, data } : item)),
  }
}

/** 五种 placement 的唯一入口。`replace` 转 `changeNodeType`，其余走 prepare → commit。 */
export function insertNode(
  graph: WorkflowGraph,
  input: InsertNodeInput,
  rules?: NodeRules,
): { graph: WorkflowGraph; nodeId: string | null } {
  if (input.at === 'replace') {
    const next = changeNodeType(graph, input.nodeId, input.type, input.mode, rules)
    return { graph: next, nodeId: next === graph ? null : input.nodeId }
  }
  const prepared = prepareInsert(graph, input, rules)
  if (!prepared) return { graph, nodeId: null }
  return commitInsert(prepared, rules)
}

export function addFreeNode(
  graph: WorkflowGraph,
  input: {
    type: BlockEnum
    position: { x: number; y: number }
    nodeId: string
    startId?: string
    endId?: string
    mode?: AppMode
  },
  rules?: NodeRules,
) {
  return insertNode(graph, { at: 'on-pane', ...input }, rules)
}

export function addNodeAfter(graph: WorkflowGraph, input: AddNodeAfterInput, rules?: NodeRules) {
  return insertNode(graph, { at: 'after', ...input }, rules)
}

export function addNodeBefore(graph: WorkflowGraph, input: AddNodeBeforeInput, rules?: NodeRules) {
  return insertNode(graph, { at: 'before', ...input }, rules)
}

export function insertNodeOnEdge(
  graph: WorkflowGraph,
  input: InsertNodeOnEdgeInput,
  rules?: NodeRules,
) {
  return insertNode(graph, { at: 'on-edge', ...input }, rules)
}

/** 受保护节点不动。删容器时子节点（含锚点）一并带走，避免孤儿锚点留在图里。 */
export function removeNode(graph: WorkflowGraph, nodeId: string, rules?: NodeRules): WorkflowGraph {
  const node = findNode(graph, nodeId)
  if (!node || isProtectedType(node.data.type, rules)) return graph

  const removed = new Set(
    isContainerType(node.data.type, rules)
      ? graph.nodes
          .filter((item) => item.id === nodeId || item.parentNode === nodeId)
          .map((item) => item.id)
      : [nodeId],
  )

  const remaining = graph.nodes.filter((item) => !removed.has(item.id))
  return persistLayers({
    ...snapshotGraph(graph),
    nodes: remaining.map((item) => ({
      ...item,
      data: scrubDeletedRefs(item.data, removed) as typeof item.data,
    })),
    edges: graph.edges.filter((edge) => !removed.has(edge.source) && !removed.has(edge.target)),
  })
}

export function removeEdge(graph: WorkflowGraph, edgeId: string): WorkflowGraph {
  if (!graph.edges.some((edge) => edge.id === edgeId)) return graph
  return persistLayers({
    ...snapshotGraph(graph),
    edges: graph.edges.filter((edge) => edge.id !== edgeId),
  })
}

/**
 * 单节点粘贴。容器必须走 `pasteNodes`（clipboard），这里拒绝以免丢子孙。
 * 父容器还在才继承隶属；否则升顶层并 `withNextStack`，避免叠到旧 lift 上。
 */
export function pasteNode(
  graph: WorkflowGraph,
  node: WorkflowNode,
  newId: string,
  position?: { x: number; y: number },
  rules?: NodeRules,
): { graph: WorkflowGraph; nodeId: string | null } {
  if (isProtectedType(node.data.type, rules) || isContainerType(node.data.type, rules)) {
    return { graph, nodeId: null }
  }

  const parentStillExists = Boolean(node.parentNode && findNode(graph, node.parentNode))
  const nextPosition =
    position ??
    findFreePosition(
      graph,
      node,
      {
        width: nodeOccupiedWidth(node, rules),
        height: nodeOccupiedHeight(node, rules),
      },
      undefined,
      'horizontal',
      rules,
    )
  const copy = withNextStack(graph, {
    id: newId,
    type: CUSTOM_NODE,
    position: nextPosition,
    width: node.width,
    height: node.height,
    style: node.style ? { ...node.style } : undefined,
    selected: true,
    parentNode: parentStillExists ? node.parentNode : undefined,
    extent: parentStillExists ? CONTAINER_CHILD_EXTENT : undefined,
    expandParent: parentStillExists ? false : undefined,
    data: cloneData({
      ...node.data,
      ...containerMembershipInGraph(
        graph.nodes,
        parentStillExists ? node.parentNode : undefined,
        rules,
      ),
    }),
  })

  const added = {
    ...snapshotGraph(graph),
    nodes: [...graph.nodes.map((item) => ({ ...item, selected: false })), copy],
  }
  return {
    nodeId: copy.id,
    graph: persistLayers(
      copy.parentNode ? fitContainerInGraph(added, copy.parentNode, rules) : added,
    ),
  }
}

export function duplicateNode(
  graph: WorkflowGraph,
  nodeId: string,
  newId: string,
): { graph: WorkflowGraph; nodeId: string | null } {
  const clip = copyNodes(graph, [nodeId])
  if (!clip) return { graph, nodeId: null }
  let n = 0
  const result = pasteNodes(graph, clip, () => {
    n += 1
    return n === 1 ? newId : `${newId}-${n}`
  })
  return { graph: result.graph, nodeId: result.nodeIds[0] ?? null }
}

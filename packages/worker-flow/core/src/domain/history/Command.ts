import { persistLayers } from '@mg/worker-flow-core/domain/canvas/layers'
import type {
  PersistentGraph,
  WorkflowEdge,
  WorkflowNode,
} from '@mg/worker-flow-core/types/workflow'

export const WorkflowCommandType = {
  AddNode: 'add-node',
  RemoveNode: 'remove-node',
  MoveNode: 'move-node',
  UpdateNodeData: 'update-node-data',
  AddEdge: 'add-edge',
  RemoveEdge: 'remove-edge',
  UpdateEdge: 'update-edge',
  ImportGraph: 'import-graph',
} as const

export type WorkflowCommandType = (typeof WorkflowCommandType)[keyof typeof WorkflowCommandType]

export type WorkflowCommand = {
  type: WorkflowCommandType
  apply: (graph: PersistentGraph) => PersistentGraph
  undo: (graph: PersistentGraph) => PersistentGraph
}

export type GraphCommand = WorkflowCommand

function persist(graph: PersistentGraph): PersistentGraph {
  return persistLayers(graph)
}

export function addNodeCommand(nodes: WorkflowNode[], edges: WorkflowEdge[] = []): WorkflowCommand {
  const nodeIds = new Set(nodes.map((node) => node.id))
  const edgeIds = new Set(edges.map((edge) => edge.id))
  return {
    type: WorkflowCommandType.AddNode,
    apply: (graph) =>
      persist({
        ...graph,
        nodes: [...graph.nodes.filter((node) => !nodeIds.has(node.id)), ...nodes],
        edges: [...graph.edges.filter((edge) => !edgeIds.has(edge.id)), ...edges],
      }),
    undo: (graph) =>
      persist({
        ...graph,
        nodes: graph.nodes.filter((node) => !nodeIds.has(node.id)),
        edges: graph.edges.filter((edge) => !edgeIds.has(edge.id)),
      }),
  }
}

export function removeNodeCommand(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[] = [],
): WorkflowCommand {
  const added = addNodeCommand(nodes, edges)
  return {
    type: WorkflowCommandType.RemoveNode,
    apply: added.undo,
    undo: added.apply,
  }
}

export function moveNodeCommand(
  moves: Array<{ id: string; from: { x: number; y: number }; to: { x: number; y: number } }>,
): WorkflowCommand {
  function place(graph: PersistentGraph, key: 'from' | 'to'): PersistentGraph {
    const byId = new Map(moves.map((move) => [move.id, move[key]]))
    return persist({
      ...graph,
      nodes: graph.nodes.map((node) => {
        const position = byId.get(node.id)
        return position ? { ...node, position } : node
      }),
    })
  }
  return {
    type: WorkflowCommandType.MoveNode,
    apply: (graph) => place(graph, 'to'),
    undo: (graph) => place(graph, 'from'),
  }
}

export function updateNodeDataCommand(
  patches: Array<{ id: string; before: WorkflowNode['data']; after: WorkflowNode['data'] }>,
): WorkflowCommand {
  function write(graph: PersistentGraph, key: 'before' | 'after'): PersistentGraph {
    const byId = new Map(patches.map((patch) => [patch.id, patch[key]]))
    return persist({
      ...graph,
      nodes: graph.nodes.map((node) => {
        const data = byId.get(node.id)
        return data ? { ...node, data } : node
      }),
    })
  }
  return {
    type: WorkflowCommandType.UpdateNodeData,
    apply: (graph) => write(graph, 'after'),
    undo: (graph) => write(graph, 'before'),
  }
}

export function addEdgeCommand(edges: WorkflowEdge[]): WorkflowCommand {
  const ids = new Set(edges.map((edge) => edge.id))
  return {
    type: WorkflowCommandType.AddEdge,
    apply: (graph) =>
      persist({
        ...graph,
        edges: [...graph.edges.filter((edge) => !ids.has(edge.id)), ...edges],
      }),
    undo: (graph) => persist({ ...graph, edges: graph.edges.filter((edge) => !ids.has(edge.id)) }),
  }
}

export function removeEdgeCommand(edges: WorkflowEdge[]): WorkflowCommand {
  const added = addEdgeCommand(edges)
  return {
    type: WorkflowCommandType.RemoveEdge,
    apply: added.undo,
    undo: added.apply,
  }
}

export function updateEdgeCommand(
  patches: Array<{ id: string; before: WorkflowEdge; after: WorkflowEdge }>,
): WorkflowCommand {
  function write(graph: PersistentGraph, key: 'before' | 'after'): PersistentGraph {
    const byId = new Map(patches.map((patch) => [patch.id, patch[key]]))
    return persist({
      ...graph,
      edges: graph.edges.map((edge) => byId.get(edge.id) ?? edge),
    })
  }
  return {
    type: WorkflowCommandType.UpdateEdge,
    apply: (graph) => write(graph, 'after'),
    undo: (graph) => write(graph, 'before'),
  }
}

export function importGraphCommand(
  before: PersistentGraph,
  after: PersistentGraph,
): WorkflowCommand {
  return {
    type: WorkflowCommandType.ImportGraph,
    apply: () => after,
    undo: () => before,
  }
}

/** 兼容旧调用：整图替换。新代码请走语义 Command。 */
export function snapshotCommand(
  _type: string,
  before: PersistentGraph,
  after: PersistentGraph,
): WorkflowCommand {
  return importGraphCommand(before, after)
}

export function withCommandAfter(
  command: WorkflowCommand,
  after: PersistentGraph,
): WorkflowCommand {
  return {
    type: command.type,
    apply: () => after,
    undo: command.undo,
  }
}

export function mergeUpdateNodeData(
  first: WorkflowCommand,
  next: WorkflowCommand,
): WorkflowCommand {
  if (first.type !== WorkflowCommandType.UpdateNodeData) return next
  return {
    type: WorkflowCommandType.UpdateNodeData,
    apply: next.apply,
    undo: first.undo,
  }
}

function sameIds(left: ReadonlyArray<{ id: string }>, right: ReadonlyArray<{ id: string }>) {
  if (left.length !== right.length) return false
  const ids = new Set(left.map((item) => item.id))
  return right.every((item) => ids.has(item.id))
}

/**
 * 从一对图推出语义 Command。结构变更优先，对齐文档 17.2。
 */
export function commandFromGraphs(
  before: PersistentGraph,
  after: PersistentGraph,
): WorkflowCommand {
  const beforeNodeIds = new Set(before.nodes.map((node) => node.id))
  const afterNodeIds = new Set(after.nodes.map((node) => node.id))
  const addedNodes = after.nodes.filter((node) => !beforeNodeIds.has(node.id))
  const removedNodes = before.nodes.filter((node) => !afterNodeIds.has(node.id))
  const addedEdges = after.edges.filter((edge) => !before.edges.some((item) => item.id === edge.id))
  const removedEdges = before.edges.filter(
    (edge) => !after.edges.some((item) => item.id === edge.id),
  )

  if (addedNodes.length > 0 && removedNodes.length === 0) {
    return addNodeCommand(addedNodes, addedEdges)
  }
  if (removedNodes.length > 0 && addedNodes.length === 0) {
    return removeNodeCommand(removedNodes, removedEdges)
  }
  if (
    addedNodes.length === 0 &&
    removedNodes.length === 0 &&
    addedEdges.length > 0 &&
    removedEdges.length === 0 &&
    sameIds(before.nodes, after.nodes)
  ) {
    return addEdgeCommand(addedEdges)
  }
  if (
    addedNodes.length === 0 &&
    removedNodes.length === 0 &&
    removedEdges.length > 0 &&
    addedEdges.length === 0
  ) {
    return removeEdgeCommand(removedEdges)
  }

  if (sameIds(before.nodes, after.nodes) && addedEdges.length === 0 && removedEdges.length === 0) {
    const beforeById = new Map(before.nodes.map((node) => [node.id, node]))
    const moves: Array<{
      id: string
      from: { x: number; y: number }
      to: { x: number; y: number }
    }> = []
    const dataPatches: Array<{
      id: string
      before: WorkflowNode['data']
      after: WorkflowNode['data']
    }> = []
    for (const node of after.nodes) {
      const prev = beforeById.get(node.id)
      if (!prev) continue
      if (prev.position.x !== node.position.x || prev.position.y !== node.position.y) {
        moves.push({ id: node.id, from: prev.position, to: node.position })
      }
      if (JSON.stringify(prev.data) !== JSON.stringify(node.data)) {
        dataPatches.push({ id: node.id, before: prev.data, after: node.data })
      }
    }
    if (dataPatches.length > 0 && moves.length === 0) return updateNodeDataCommand(dataPatches)
    if (moves.length > 0 && dataPatches.length === 0) return moveNodeCommand(moves)

    if (sameIds(before.edges, after.edges)) {
      const beforeEdges = new Map(before.edges.map((edge) => [edge.id, edge]))
      const edgePatches: Array<{ id: string; before: WorkflowEdge; after: WorkflowEdge }> = []
      for (const edge of after.edges) {
        const prev = beforeEdges.get(edge.id)
        if (prev && JSON.stringify(prev) !== JSON.stringify(edge)) {
          edgePatches.push({ id: edge.id, before: prev, after: edge })
        }
      }
      if (edgePatches.length > 0 && moves.length === 0 && dataPatches.length === 0) {
        return updateEdgeCommand(edgePatches)
      }
    }
  }

  return importGraphCommand(before, after)
}

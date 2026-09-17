import { toRaw } from 'vue'
import { DEFAULT_VIEWPORT } from '@mg/worker-flow-core/constants/workflow'
import type { Viewport, WorkflowGraph, WorkflowNode } from '@mg/worker-flow-core/types/workflow'

export function copyViewport(next: Viewport | undefined): Viewport {
  if (!next) return { ...DEFAULT_VIEWPORT }
  return { x: next.x, y: next.y, zoom: next.zoom }
}

export function detachGraph(graph: WorkflowGraph): WorkflowGraph {
  return {
    nodes: graph.nodes.map((node) => {
      const raw = toRaw(node)
      return { ...raw, data: toRaw(raw.data) }
    }),
    edges: graph.edges.map((edge) => {
      const raw = toRaw(edge)
      return { ...raw, data: toRaw(raw.data) }
    }),
  }
}

/** 恰好一个 selected 则返回其 id；一个都没有返回 null；多个返回 undefined（框选）。 */
export function selectedIdOf(list: WorkflowNode[]): string | null | undefined {
  let found: string | null = null
  for (const node of list) {
    if (!node.selected) continue
    if (found !== null) return undefined
    found = node.id
  }
  return found
}

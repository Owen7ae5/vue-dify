import type { AppMode, BlockEnum, XYPosition } from '@mg/worker-flow-core/types/workflow'

export type GraphConnection = {
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
}

type InsertNodeBase = {
  type: BlockEnum
  nodeId: string
  startId?: string
  endId?: string
  mode?: AppMode
}

export type AddNodeAfterInput = InsertNodeBase & {
  sourceId: string
  sourceHandle?: string
}

export type AddNodeBeforeInput = InsertNodeBase & {
  targetId: string
  targetHandle?: string
}

export type InsertNodeOnEdgeInput = InsertNodeBase & {
  edgeId: string
}

export type InsertNodeOnPaneInput = InsertNodeBase & {
  position: XYPosition
}

export type ReplaceNodeInput = InsertNodeBase

/**
 * Insert 只有这五种 placement，不要发明平行操作名。
 * `replace` 是改已有节点 type，不新建；`on-pane` 在编排层先落成 candidate，真正入图走 `addNodeAt`。
 */
export type InsertAt = 'after' | 'before' | 'on-edge' | 'on-pane' | 'replace'

export type InsertNodeInput =
  | ({ at: 'after' } & AddNodeAfterInput)
  | ({ at: 'before' } & AddNodeBeforeInput)
  | ({ at: 'on-edge' } & InsertNodeOnEdgeInput)
  | ({ at: 'on-pane' } & InsertNodeOnPaneInput)
  | ({ at: 'replace' } & ReplaceNodeInput)

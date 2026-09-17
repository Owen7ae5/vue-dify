import type {
  PopoverBox,
  PopoverPlacement,
  SelectorAnchor,
  SelectorMode,
} from '@mg/worker-flow-core/domain/chrome'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { createCanvasStore, createWorkflowChrome } from './store'

export type { SelectorMode }

export type SelectorPosition = {
  x: number
  y: number
}

export type SelectorOpenPosition = SelectorPosition | SelectorAnchor

export type NodeMenuState = {
  nodeId: string
  x: number
  y: number
  anchor?: PopoverBox
  placement?: PopoverPlacement
  offset?: number
}

export type EdgeMenuState = {
  edgeId: string
  x: number
  y: number
}

export type CandidateState = {
  type: BlockEnum
  x: number
  y: number
}

export type BlockSelectorState = {
  open: boolean
  mode: SelectorMode
  sourceId: string
  sourceHandle: string
  edgeId: string
  targetId: string
  targetHandle: string
  x: number
  y: number
  flowX: number
  flowY: number
  anchor: SelectorAnchor | null
}

export type WorkflowChrome = ReturnType<typeof createWorkflowChrome>
export type CanvasStore = ReturnType<typeof createCanvasStore>

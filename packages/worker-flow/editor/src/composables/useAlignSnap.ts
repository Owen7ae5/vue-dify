import { shallowRef } from 'vue'
import { tryOnScopeDispose } from '@vueuse/core'
import { useVueFlow } from '@vue-flow/core'
import { SNAP_THRESHOLD } from '@mg/worker-flow-core/constants/workflow'
import { otherBoxes, snapDrag } from '@mg/worker-flow-core/domain/canvas/snap'
import type {
  HelperLine,
  SnapBox,
  SnapResult,
  SnapSourceNode,
} from '@mg/worker-flow-core/domain/canvas/snap'
import type { NodeChange, NodePositionChange, XYPosition } from '@vue-flow/core'

/**
 * vue-flow 的 NodePositionChange 把 position 声明为可选，而拖拽中的变更一定带 position。
 * 把这个已在守卫里校验过的事实写进返回类型，下游就不必反复判空。
 */
type DragMove = NodePositionChange & { position: XYPosition }

type SnapSession = {
  draggedId: string
  nodes: SnapSourceNode[]
  otherBoxes: SnapBox[]
}

function isDragMove(change: NodeChange): change is DragMove {
  return change.type === 'position' && Boolean(change.dragging && change.position)
}

function toSource(node: SnapSourceNode, position: SnapSourceNode['position']): SnapSourceNode {
  const dx = position.x - node.position.x
  const dy = position.y - node.position.y
  const computed = node.computedPosition
  return {
    id: node.id,
    position,
    width: node.dimensions?.width ?? node.width,
    height: node.dimensions?.height ?? node.height,
    parentNode: node.parentNode,
    data: node.data,
    dimensions: node.dimensions,
    computedPosition: computed ? { x: computed.x + dx, y: computed.y + dy } : undefined,
  }
}

function applyDelta(moving: DragMove[], result: SnapResult) {
  if (result.dx || result.dy) {
    for (const change of moving) {
      change.position.x += result.dx
      change.position.y += result.dy
    }
  }
}

export function useAlignSnap() {
  const { viewport, getNodes } = useVueFlow()
  const lines = shallowRef<HelperLine[]>([])
  let session: SnapSession | null = null
  let frameResult: SnapResult | null = null
  let rafId = 0

  function graphNodes() {
    return getNodes.value as SnapSourceNode[]
  }

  function cancelFrame() {
    if (!rafId) return
    cancelAnimationFrame(rafId)
    rafId = 0
    frameResult = null
  }

  function scheduleFrameReset() {
    if (rafId) return
    rafId = requestAnimationFrame(() => {
      rafId = 0
      frameResult = null
    })
  }

  function begin(draggedId: string) {
    const nodes = graphNodes()
    const byId = new Map(nodes.map((node) => [node.id, node]))
    const dragged = byId.get(draggedId)
    if (!dragged) {
      session = null
      return
    }
    session = {
      draggedId,
      nodes,
      otherBoxes: otherBoxes(nodes, [dragged], byId),
    }
    frameResult = null
  }

  function clear() {
    cancelFrame()
    session = null
    lines.value = []
  }

  function apply(changes: NodeChange[]) {
    const moving = changes.filter(isDragMove)
    if (moving.length !== 1) {
      if (
        moving.length > 1 ||
        changes.some((change) => change.type === 'position' && change.dragging === false)
      ) {
        lines.value = []
        cancelFrame()
      }
      return
    }

    const move = moving[0]
    if (!move) return
    if (session?.draggedId !== move.id) begin(move.id)
    if (!session) return

    const live = graphNodes().find((node) => node.id === move.id)
    if (!live) return

    if (!frameResult) {
      const dragged = toSource(live, move.position)
      frameResult = snapDrag(
        session.nodes,
        [dragged],
        SNAP_THRESHOLD / (viewport.value.zoom || 1),
        {
          otherBoxes: session.otherBoxes,
        },
      )
      scheduleFrameReset()
    }

    applyDelta(moving, frameResult)
    lines.value = frameResult.lines
  }

  tryOnScopeDispose(clear)

  return {
    lines,
    begin,
    apply,
    clear,
  }
}

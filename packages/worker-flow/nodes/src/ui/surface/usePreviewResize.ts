import type { GraphActions } from '@mg/worker-flow-core/domain/ports'
import { useGraphActions } from './useGraphActions'

/**
 * 节点缩放手势。自己打开的 Preview 才在结束时提交；嵌在拖拽里则只改尺寸。
 */
export function usePreviewResize(nodeId: () => string, actions: GraphActions = useGraphActions()) {
  let ignoreEnterUntil = 0
  let owned = false

  function onResizeStart() {
    ignoreEnterUntil = Number.POSITIVE_INFINITY
    owned = actions.beginPreview()
  }

  function onResize(event: { params: { width: number; height: number } }) {
    actions.previewNodeSize(nodeId(), event.params.width, event.params.height)
  }

  function onResizeEnd() {
    if (owned) actions.commitPreview()
    owned = false
    ignoreEnterUntil = Date.now() + 200
  }

  function consumeResizeGesture() {
    if (Date.now() >= ignoreEnterUntil) return false
    ignoreEnterUntil = 0
    return true
  }

  return { onResizeStart, onResize, onResizeEnd, consumeResizeGesture }
}

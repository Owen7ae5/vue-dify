import {
  useGraphActions,
  type EditorGraphActions,
} from '@mg/worker-flow-editor/composables/useGraphActions'

/**
 * 节点缩放手势。自己打开的 Preview 才在结束时提交；嵌在拖拽里则只改尺寸。
 * 松手后 200ms 内的 pointerenter 当残影吞掉，避免缩放结束立刻进 Note 编辑。
 */
export function usePreviewResize(nodeId: () => string, actions?: EditorGraphActions) {
  const _actions = actions ?? useGraphActions()
  let ignoreEnterUntil = 0
  let owned = false

  function onResizeStart() {
    ignoreEnterUntil = Number.POSITIVE_INFINITY
    owned = _actions.beginPreview()
  }

  function onResize(event: { params: { width: number; height: number } }) {
    _actions.previewNodeSize(nodeId(), event.params.width, event.params.height)
  }

  function onResizeEnd() {
    if (owned) _actions.commitPreview()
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

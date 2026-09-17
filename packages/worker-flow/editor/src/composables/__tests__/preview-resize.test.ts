import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useHistoryStore: ReturnType<typeof withEditorStores>['use']['useHistoryStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
import { usePreviewResize } from '@mg/worker-flow-editor/composables/usePreviewResize'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

describe('usePreviewResize', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useHistoryStore,
      useGraphActions,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('records one history entry and swallows the following click', () => {
    const canvas = useWorkflowStore()
    const history = useHistoryStore()
    const start = canvas.nodes[0]!
    const resize = usePreviewResize(() => start.id, useGraphActions())
    const before = history.historyCount
    const nextWidth = (start.width ?? 100) + 40
    const nextHeight = start.height ?? 90

    resize.onResizeStart()
    resize.onResize({ params: { width: nextWidth, height: nextHeight } })
    resize.onResizeEnd()

    expect(canvas.nodes[0]?.width).toBe(nextWidth)
    expect(canvas.nodes[0]?.height).toBe(nextHeight)
    expect(history.historyCount).toBe(before + 1)
    expect(resize.consumeResizeGesture()).toBe(true)
    expect(resize.consumeResizeGesture()).toBe(false)
  })
})

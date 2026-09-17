import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

describe('mutateNodeInPlace', () => {
  let stores: ReturnType<typeof withEditorStores>['stores']
  let graphActions: ReturnType<ReturnType<typeof withEditorStores>['use']['useGraphActions']>
  beforeEach(() => {
    const ctx = withEditorStores()
    stores = ctx.stores
    graphActions = ctx.use.useGraphActions()
    graphActions.importYaml(EXAMPLE_DSL)
  })
  afterEach(() => undefined)

  it('不替换 nodes 数组引用', () => {
    const canvas = stores.workflow
    const start = canvas.nodes[0]!
    const prev = canvas.nodes
    const prevWidth = start.width ?? 100

    canvas.mutateNodeInPlace(start.id, { width: prevWidth + 20 })

    expect(canvas.nodes).toBe(prev)
    expect(canvas.nodes[0]?.width).toBe(prevWidth + 20)
  })

  it('未知 id 是空操作', () => {
    const canvas = stores.workflow
    const prev = canvas.nodes
    canvas.mutateNodeInPlace('missing', { width: 1 })
    expect(canvas.nodes).toBe(prev)
  })
})

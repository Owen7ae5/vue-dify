import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useCanvasStore: ReturnType<typeof withEditorStores>['use']['useCanvasStore']
let useUiStore: ReturnType<typeof withEditorStores>['use']['useUiStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
import { useNodeActions } from '@mg/worker-flow-editor/composables/useNodeActions'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

describe('useNodeActions', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useCanvasStore,
      useUiStore,
      useGraphActions,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('addNode 走注册表，未知类型不入图', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const actions = useNodeActions({
      workflow,
      canvas,
      actions: useGraphActions(),
    })
    const before = workflow.nodes.length

    actions.addNode('not-a-block' as BlockEnum, { x: 240, y: 80 })
    expect(workflow.nodes).toHaveLength(before)

    actions.addNode(BlockEnum.LLM, { x: 240, y: 80 })
    expect(workflow.nodes.some((node) => node.data.type === BlockEnum.LLM)).toBe(true)
  })

  it('openNode 对齐选中、打开面板', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useNodeActions({
      workflow,
      canvas,
      actions: useGraphActions(),
    })
    const start = workflow.nodes[0]!

    actions.openNode(start.id)

    expect(canvas.selectedNodeIds).toEqual([start.id])
    expect(ui.selectedNodeId).toBe(start.id)
    expect(ui.panelOpen).toBe(true)
  })

  it('deleteNode 删掉目标并关掉面板节点', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useNodeActions({
      workflow,
      canvas,
      actions: useGraphActions(),
    })
    actions.addNode(BlockEnum.LLM, { x: 240, y: 80 })
    const llm = workflow.nodes.find((node) => node.data.type === BlockEnum.LLM)!
    actions.openNode(llm.id)
    expect(ui.selectedNodeId).toBe(llm.id)

    actions.deleteNode(llm.id)

    expect(workflow.nodes.some((node) => node.id === llm.id)).toBe(false)
    expect(ui.selectedNodeId).toBeNull()
    expect(ui.panelOpen).toBe(false)
  })

  it('deleteSelected 删当前目标', () => {
    const workflow = useWorkflowStore()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const actions = useNodeActions({
      workflow,
      canvas,
      actions: useGraphActions(),
    })
    actions.addNode(BlockEnum.Code, { x: 240, y: 80 })
    const code = workflow.nodes.find((node) => node.data.type === BlockEnum.Code)!
    actions.openNode(code.id)

    actions.deleteSelected()

    expect(workflow.nodes.some((node) => node.id === code.id)).toBe(false)
    expect(ui.selectedNodeId).toBeNull()
  })
})

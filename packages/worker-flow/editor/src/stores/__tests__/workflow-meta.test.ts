import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useWorkflowMetaStore: ReturnType<typeof withEditorStores>['use']['useWorkflowMetaStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
import { AppMode, BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

describe('workflow-meta store', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useWorkflowMetaStore,
      useGraphActions,
      dispose: disposeStores,
    } = withEditorStores().use)
  })
  afterEach(() => disposeStores?.())

  it('hydrateMeta 写入名称、模式与变量池', () => {
    const meta = useWorkflowMetaStore()
    expect(meta.appName).toBe('示例工作流')
    expect(meta.appMode).toBe(AppMode.Workflow)

    meta.hydrateMeta({
      name: '新流程',
      mode: AppMode.AdvancedChat,
      environmentVariables: [{ id: 'env-1', name: 'K', value: '1', value_type: VarType.string }],
      conversationVariables: [],
    })
    expect(meta.appName).toBe('新流程')
    expect(meta.appMode).toBe(AppMode.AdvancedChat)
    expect(meta.environmentVariables).toEqual([
      { id: 'env-1', name: 'K', value: '1', value_type: VarType.string },
    ])
  })

  it('canAddPrevNode 在已有入边或起点上为 false', () => {
    useGraphActions().importYaml(EXAMPLE_DSL)
    const meta = useWorkflowMetaStore()
    const canvas = useWorkflowStore()
    const start = canvas.nodes[0]!
    expect(canvas.canAddPrevNode(start.id, meta.appMode)).toBe(false)

    useGraphActions().addNodeAfter(BlockEnum.LLM, start.id)
    const llm = canvas.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    expect(canvas.canAddPrevNode(llm!.id, meta.appMode)).toBe(false)
  })
})

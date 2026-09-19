import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useValidationStore: ReturnType<typeof withEditorStores>['use']['useValidationStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

describe('validation store', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useValidationStore,
      useGraphActions,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('从当前图画派生 issues，并按节点取出徽标', () => {
    const canvas = useWorkflowStore()
    const validation = useValidationStore()
    const llm = canvas.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()

    expect(validation.result.errors).toBeGreaterThan(0)
    expect(validation.issuesOf(llm!.id).some((issue) => issue.message === '请选择模型')).toBe(true)
    expect(validation.issuesOfField(llm!.id, 'model')).toEqual([
      expect.objectContaining({ field: 'model', message: '请选择模型' }),
    ])
    expect(validation.badgeOf(llm!.id)).toEqual({ level: 'error', title: '请选择模型' })
  })

  it('换文档立刻收敛，不等防抖', () => {
    const canvas = useWorkflowStore()
    const validation = useValidationStore()
    useGraphActions().addNodeAt(BlockEnum.Code, { x: 400, y: 180 })
    expect(canvas.nodes.some((node) => node.data.type === BlockEnum.Code)).toBe(true)

    useGraphActions().importYaml(EXAMPLE_DSL)
    const llm = canvas.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(canvas.nodes.some((node) => node.data.type === BlockEnum.Code)).toBe(false)
    expect(validation.badgeOf(llm!.id)).toEqual({ level: 'error', title: '请选择模型' })
  })

  it('孤立且配置完整的节点只显示 warning 徽标', () => {
    const canvas = useWorkflowStore()
    const before = new Set(canvas.nodes.map((node) => node.id))
    useGraphActions().addNodeAt(BlockEnum.Code, { x: 400, y: 180 })
    const code = canvas.nodes.find((node) => !before.has(node.id))
    expect(code).toBeTruthy()

    const validation = useValidationStore()
    validation.refresh()
    expect(validation.badgeOf(code!.id)).toEqual({
      level: 'warning',
      title: '此节点尚未连接到其他节点',
    })
  })

  it('防抖窗口内徽标保持旧值，refresh 后收敛', () => {
    const canvas = useWorkflowStore()
    const before = new Set(canvas.nodes.map((node) => node.id))
    useGraphActions().addNodeAt(BlockEnum.Code, { x: 400, y: 180 })
    const code = canvas.nodes.find((node) => !before.has(node.id))
    expect(code).toBeTruthy()

    // 防抖未触发时结果仍是旧快照——按键路径上不重算
    const validation = useValidationStore()
    expect(validation.badgeOf(code!.id)).toBeNull()
    validation.refresh()
    expect(validation.badgeOf(code!.id)).toEqual({
      level: 'warning',
      title: '此节点尚未连接到其他节点',
    })
  })

  it('字段错误同步收敛，徽标仍等防抖', () => {
    const canvas = useWorkflowStore()
    const validation = useValidationStore()
    const actions = useGraphActions()
    const llm = canvas.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    expect(validation.issuesOfField(llm!.id, 'model')).toEqual([
      expect.objectContaining({ field: 'model', message: '请选择模型' }),
    ])

    actions.updateNodeData(
      llm!.id,
      {
        model: { provider: 'openai', name: 'gpt-4o-mini', mode: 'chat' },
      },
      BlockEnum.LLM,
    )
    expect(validation.issuesOfField(llm!.id, 'model')).toEqual([])
    expect(validation.badgeOf(llm!.id)).toEqual({ level: 'error', title: '请选择模型' })
    validation.refresh()
    expect(validation.badgeOf(llm!.id)).not.toEqual({ level: 'error', title: '请选择模型' })
  })

  it('选中变化不重算图级校验，徽标对象保持同一引用', () => {
    const canvas = useWorkflowStore()
    const validation = useValidationStore()
    const llm = canvas.nodes.find((node) => node.data.type === BlockEnum.LLM)
    const start = canvas.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(llm && start).toBeTruthy()
    const badge = validation.badgeOf(llm!.id)
    expect(badge).toEqual({ level: 'error', title: '请选择模型' })

    canvas.applySelection(start!.id)
    validation.refresh()
    expect(validation.badgeOf(llm!.id)).toBe(badge)
  })

  it('迭代节点展示自身配置错误徽标', () => {
    const canvas = useWorkflowStore()
    const actions = useGraphActions()
    const start = canvas.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    actions.addNodeAfter(BlockEnum.Iteration, start!.id)
    const iter = canvas.nodes.find((node) => node.data.type === BlockEnum.Iteration)
    expect(iter).toBeTruthy()
    const validation = useValidationStore()
    validation.refresh()
    const badge = validation.badgeOf(iter!.id)
    expect(badge?.level).toBe('error')
    expect(badge?.title).toMatch(/迭代/)
  })
})

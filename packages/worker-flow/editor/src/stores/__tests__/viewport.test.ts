import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'
import { DEFAULT_VIEWPORT } from '@mg/worker-flow-core/constants/workflow'
import { EXAMPLE_DSL, parseDsl } from '@mg/worker-flow-dsl'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

describe('viewport 往返', () => {
  let disposeStores: (() => void) | undefined
  let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
  let useUiStore: ReturnType<typeof withEditorStores>['use']['useUiStore']
  let useHistoryStore: ReturnType<typeof withEditorStores>['use']['useHistoryStore']
  let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useUiStore,
      useHistoryStore,
      useGraphActions,
      dispose: disposeStores,
    } = withEditorStores().use)
  })
  afterEach(() => disposeStores?.())

  it('导入含 viewport 的 DSL，导出后视口一致', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    actions.importYaml(EXAMPLE_DSL)

    const imported = { ...workflow.viewport }
    expect(imported).toEqual(parseDsl(EXAMPLE_DSL).viewport)
    expect(parseDsl(actions.exportYaml()).viewport).toEqual(imported)
  })

  it('reset 回到初始化镜头；导入反显文件里的视口', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    actions.importYaml(EXAMPLE_DSL)
    const panned = { x: 12, y: -40, zoom: 1.25 }
    workflow.syncViewport(panned)
    const yaml = actions.exportYaml()
    expect(parseDsl(yaml).viewport).toEqual(panned)

    actions.resetToStart()
    expect(workflow.viewport).toEqual({ ...DEFAULT_VIEWPORT })

    actions.importYaml(yaml)
    expect(workflow.viewport).toEqual(panned)
    expect(parseDsl(actions.exportYaml()).viewport).toEqual(panned)
  })

  it('导入缺 viewport 的 DSL 时使用默认镜头，不沿用上一份图的镜头', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    actions.importYaml(EXAMPLE_DSL)
    workflow.syncViewport({ x: 99, y: -8, zoom: 1.5 })

    const yaml = EXAMPLE_DSL.replace(/\n {4}viewport:\n(?: {6}.+\n)+/, '\n')
    expect(parseDsl(yaml).viewport).toBeUndefined()

    actions.importYaml(yaml)
    expect(workflow.viewport).toEqual({ ...DEFAULT_VIEWPORT })
    expect(parseDsl(actions.exportYaml()).viewport).toEqual({ ...DEFAULT_VIEWPORT })
  })

  it('整理布局请求 fitView，但不在无画布时改写 store 视口', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    const ui = useUiStore()
    actions.importYaml(EXAMPLE_DSL)
    const panned = { x: 12, y: -40, zoom: 1.25 }
    workflow.syncViewport(panned)
    const beforeFit = ui.fitViewSeq

    actions.organizeNodes()
    expect(ui.fitViewSeq).toBe(beforeFit + 1)
    expect(workflow.viewport).toEqual(panned)
  })

  it('平移画布后导出的是平移后的视口', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    actions.importYaml(EXAMPLE_DSL)

    const panned = { x: 12, y: -40, zoom: 1.25 }
    workflow.syncViewport(panned)
    expect(parseDsl(actions.exportYaml()).viewport).toEqual(panned)
  })

  it('改图不会把视口抹掉', () => {
    const workflow = useWorkflowStore()
    const actions = useGraphActions()
    actions.importYaml(EXAMPLE_DSL)
    workflow.syncViewport({ x: 5, y: 6, zoom: 1.1 })
    const startId = workflow.nodes[0]!.id

    actions.addNodeAfter(BlockEnum.LLM, startId)
    expect(workflow.viewport).toEqual({ x: 5, y: 6, zoom: 1.1 })
  })

  it('历史快照不含 viewport：撤销改图不把镜头倒回去', () => {
    const workflow = useWorkflowStore()
    const history = useHistoryStore()
    const actions = useGraphActions()
    actions.importYaml(EXAMPLE_DSL)
    const beforeCount = workflow.nodes.length
    const startId = workflow.nodes[0]!.id
    workflow.syncViewport({ x: 11, y: 22, zoom: 1.5 })

    actions.addNodeAfter(BlockEnum.Code, startId)
    expect(workflow.nodes).toHaveLength(beforeCount + 1)

    history.undo()
    expect(workflow.viewport).toEqual({ x: 11, y: 22, zoom: 1.5 })
    expect(workflow.nodes).toHaveLength(beforeCount)
  })
})

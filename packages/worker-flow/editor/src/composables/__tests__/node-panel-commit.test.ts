import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useUiStore: ReturnType<typeof withEditorStores>['use']['useUiStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
import { useNodePanelCommit } from '@mg/worker-flow-editor/composables/useNodePanelCommit'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

function selectNew(type: BlockEnum) {
  const actions = useGraphActions()
  const canvas = useWorkflowStore()
  actions.addNodeAt(type, { x: 400, y: 180 })
  const node = canvas.nodes.find((item) => item.data.type === type)
  expect(node).toBeTruthy()
  actions.selectNode(node!.id)
  return node!
}

describe('useNodePanelCommit', () => {
  let disposeStores: (() => void) | undefined

  function panelCommitDeps() {
    return {
      ui: useUiStore(),
      workflow: useWorkflowStore(),
      actions: useGraphActions(),
    }
  }

  beforeEach(() => {
    ;({
      useWorkflowStore,
      useUiStore,
      useGraphActions,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('把补丁写到当前选中节点上', () => {
    const canvas = useWorkflowStore()
    const node = selectNew(BlockEnum.DocExtractor)
    const { commit } = useNodePanelCommit([BlockEnum.DocExtractor], panelCommitDeps())

    commit({ variable_selector: ['a', 'b'] })
    const data = canvas.nodes.find((item) => item.id === node.id)?.data
    expect(data && 'variable_selector' in data ? data.variable_selector : null).toEqual(['a', 'b'])
  })

  it('无选中节点时静默跳过，不抛错', () => {
    useGraphActions().selectNode(null)
    const { commit } = useNodePanelCommit([BlockEnum.DocExtractor], panelCommitDeps())
    expect(() => commit({ variable_selector: ['a'] })).not.toThrow()
  })

  it('data 在选中节点类型不匹配时为 null，而不是给出别的节点的字段', () => {
    selectNew(BlockEnum.DocExtractor)
    expect(useNodePanelCommit([BlockEnum.DocExtractor], panelCommitDeps()).data.value).toBeTruthy()
    expect(useNodePanelCommit([BlockEnum.Code], panelCommitDeps()).data.value).toBeNull()
  })

  /**
   * InputVarsField 同时服务 Start 与 StartPlaceholder。漏声明会让面板在占位节点上
   * 空白，且首次提交就在 dev 期抛错。
   */
  it('声明了全部服务类型的面板，在任一类型上都能提交', () => {
    const actions = useGraphActions()
    const canvas = useWorkflowStore()
    actions.importYaml(`version: 0.7.0
kind: app
app:
  name: t
  mode: workflow
  description: ''
  icon: 🤖
  icon_type: emoji
  icon_background: '#FFEAD5'
workflow:
  version: '0.1'
  graph:
    nodes:
      - id: 'ph-1'
        type: custom
        data:
          type: start-placeholder
          title: 开始
          desc: ''
          variables:
            - variable: query
              label: Query
              type: paragraph
              required: true
        position:
          x: 80
          y: 80
    edges: []
`)
    const node = canvas.nodes.find((item) => item.data.type === BlockEnum.StartPlaceholder)
    expect(node).toBeTruthy()
    actions.selectNode(node!.id)
    const { commit } = useNodePanelCommit(
      [BlockEnum.Start, BlockEnum.StartPlaceholder],
      panelCommitDeps(),
    )

    expect(() => commit({ variables: [] })).not.toThrow()
    const data = canvas.nodes.find((item) => item.id === node!.id)?.data
    expect(data && 'variables' in data ? data.variables : null).toEqual([])
  })

  it('提交到未声明的节点类型时抛错', () => {
    selectNew(BlockEnum.HumanInput)
    const { commit } = useNodePanelCommit([BlockEnum.Start], panelCommitDeps())
    expect(() => commit({ variables: [] })).toThrow('类型不匹配')
  })
})

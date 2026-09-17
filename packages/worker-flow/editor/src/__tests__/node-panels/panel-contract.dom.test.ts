import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '../../stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useWorkflowMetaStore: ReturnType<typeof withEditorStores>['use']['useWorkflowMetaStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
let mountWith: ReturnType<typeof withEditorStores>['use']['mountWith']
import type { createGraphActions } from '../../composables/useGraphActions'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { AppMode } from '@mg/worker-flow-core/types/workflow'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { Component } from 'vue'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'
import { PanelHostHarness } from '../../composables/__tests__/PanelHostHarness'
import type { EditorTestProvides } from '../../stores/__tests__/with-editor-stores'

let graphActions: ReturnType<typeof createGraphActions>
let editorProvides: EditorTestProvides

/**
 * 每个注册了面板的节点，选中它时面板必须真的连上那个节点。
 *
 * `tests/node-definitions.test.ts` 从源码层面查「面板声明的服务类型是否包含该节点」，
 * 这里从运行期查同一件事，判据是：**选中该类型节点时的渲染必须不同于无选中时**。
 *
 * 这个判据有区分力的原因是，服务类型漏声明时 `useNodePanelCommit` 的 `data` 恒为 null，
 * 与「无选中」完全等价，两次渲染会一模一样。只断言「挂载不抛错」是抓不到的——面板对
 * null 做了防御性渲染，正是为了不抛错。
 */

function importLoneNode(type: BlockEnum) {
  graphActions.importYaml(`version: 0.7.0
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
          type: ${type}
          title: ${type}
          desc: ''
        position:
          x: 80
          y: 80
    edges: []
`)
}

function selectNew(type: BlockEnum) {
  const canvas = useWorkflowStore()
  const meta = useWorkflowMetaStore()
  const actions = graphActions

  meta.setAppMode(nodeRegistry.get(type)?.rules?.chatOnly ? AppMode.AdvancedChat : AppMode.Workflow)
  actions.addNodeAt(type, { x: 400, y: 180 })

  let node = canvas.nodes.find((item) => item.data.type === type)
  if (!node && !nodeRegistry.get(type)?.rules?.inPalette) {
    importLoneNode(type)
    node = canvas.nodes.find((item) => item.data.type === type)
  }
  if (!node) return null
  actions.selectNode(node.id)
  return node
}

async function renderPanel(def: { panel?: () => Promise<{ default: unknown }> }) {
  const module = (await def.panel!()) as { default: Component }
  const wrapper = mountWith(PanelHostHarness(module.default), {
    global: { provide: editorProvides },
  })
  const html = wrapper.html()
  wrapper.unmount()
  return html
}

const withPanel = nodeRegistry.list().filter((def) => def.panel)

describe('面板与它所属节点的连通性', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    const ctx = withEditorStores()
    ;({
      useWorkflowStore,
      useWorkflowMetaStore,
      useGraphActions,
      mountWith,
      dispose: disposeStores,
    } = ctx.use)
    graphActions = useGraphActions()
    editorProvides = ctx.provides
    graphActions.importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('注册了面板的节点数量符合预期（防止列表为空导致断言空跑）', () => {
    // 原 28 个自定义 panel，减去 Answer/Start/3 triggers/3 schema-only → 20；另有 schema-only 由 getNodePanel 回退
    expect(withPanel).toHaveLength(20)
    expect(nodeRegistry.list()).toHaveLength(32)
  })

  it.each(withPanel.map((def) => [def.type, def] as const))(
    '%s 的面板读到了该节点的数据',
    async (type, def) => {
      const blank = await renderPanel(def)
      expect(selectNew(type), `${type} 无法落到画布上，测试覆盖不到它的面板`).toBeTruthy()
      expect(await renderPanel(def)).not.toBe(blank)
    },
  )
})

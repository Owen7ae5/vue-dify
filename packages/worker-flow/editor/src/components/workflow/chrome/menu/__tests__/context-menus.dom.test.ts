import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import EdgeContextMenu from '../EdgeContextMenu.vue'
import NodeContextMenu from '../NodeContextMenu.vue'
import PaneContextMenu from '../PaneContextMenu.vue'
import SelectionContextMenu from '../SelectionContextMenu.vue'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'
import { presentGraph } from '@mg/worker-flow-core/domain/canvas'

/**
 * 菜单项集合的决策在 domain（node-menu / chrome）。这里只钉组件接线：
 * 不同上下文渲染不同项，点击后走到对应 action。
 */


let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useCanvasStore: ReturnType<typeof withEditorStores>['use']['useCanvasStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
let mountWith: ReturnType<typeof withEditorStores>['use']['mountWith']
function item(wrapper: ReturnType<typeof mountWith>, label: string) {
  const button = wrapper
    .findAll('button[class*="__item"]')
    .find((node) => node.text().includes(label))
  expect(button, `菜单里要有「${label}」`).toBeTruthy()
  return button!
}

function clickOutside() {
  const outside = document.createElement('button')
  outside.type = 'button'
  document.body.append(outside)
  outside.dispatchEvent(
    new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }),
  )
  outside.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 }),
  )
  outside.remove()
}

/** ElPopover 的 show-after/hide-after=0 仍走 setTimeout，只 flushPromises 看不到开关。 */
async function flushLayer() {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0)
  })
  await flushPromises()
}

async function mountMenu(
  component: Parameters<typeof mountWith>[0],
  options: Parameters<typeof mountWith>[1] = {},
) {
  const wrapper = mountWith(component, { ...options, attachTo: document.body })
  await flushLayer()
  return wrapper
}

function nodeOf(type: BlockEnum) {
  const node = useWorkflowStore().nodes.find((entry) => entry.data.type === type)
  expect(node, `画布上要有 ${type}`).toBeTruthy()
  return node!
}

describe('右键菜单接线', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useCanvasStore,
      useGraphActions,
      mountWith,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('普通节点菜单含更改，不含显示作者', async () => {
    const wrapper = await mountMenu(NodeContextMenu, {
      props: { x: 12, y: 24, nodeId: nodeOf(BlockEnum.LLM).id },
    })
    const labels = wrapper.findAll('button[class*="__item"]').map((node) => node.text())

    expect(labels.some((text) => text.includes('更改节点'))).toBe(true)
    expect(labels.some((text) => text.includes('运行此步骤'))).toBe(false)
    expect(labels.some((text) => text.includes('显示作者'))).toBe(false)
    wrapper.unmount()
  })

  it('注释菜单含显示作者，不含更改节点', async () => {
    useGraphActions().addNoteAt({ x: 80, y: 80 })
    const wrapper = await mountMenu(NodeContextMenu, {
      props: { x: 12, y: 24, nodeId: nodeOf(BlockEnum.Note).id },
    })
    const labels = wrapper.findAll('button[class*="__item"]').map((node) => node.text())

    expect(labels.some((text) => text.includes('显示作者'))).toBe(true)
    expect(labels.some((text) => text.includes('更改节点'))).toBe(false)
    wrapper.unmount()
  })

  it('删除普通节点后画布上不再有它，并 close', async () => {
    const id = nodeOf(BlockEnum.LLM).id
    const wrapper = await mountMenu(NodeContextMenu, { props: { x: 12, y: 24, nodeId: id } })

    await item(wrapper, '删除').trigger('click')

    expect(useWorkflowStore().nodes.some((node) => node.id === id)).toBe(false)
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('受保护的 Start 不能删', async () => {
    const wrapper = await mountMenu(NodeContextMenu, {
      props: { x: 12, y: 24, nodeId: nodeOf(BlockEnum.Start).id },
    })

    expect(item(wrapper, '删除').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('循环/迭代容器本身可更改、拷贝、复制、删除', async () => {
    const start = nodeOf(BlockEnum.Start)
    useGraphActions().addNodeAfter(BlockEnum.Iteration, start.id)
    const iter = nodeOf(BlockEnum.Iteration)
    const wrapper = await mountMenu(NodeContextMenu, {
      props: { x: 12, y: 24, nodeId: iter.id },
    })

    expect(item(wrapper, '更改节点').attributes('disabled')).toBeUndefined()
    expect(item(wrapper, '拷贝').attributes('disabled')).toBeUndefined()
    expect(item(wrapper, '复制').attributes('disabled')).toBeUndefined()
    expect(item(wrapper, '删除').attributes('disabled')).toBeUndefined()

    await item(wrapper, '删除').trigger('click')
    expect(useWorkflowStore().nodes.some((node) => node.id === iter.id)).toBe(false)
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('容器内部锚点仍不能删', async () => {
    const start = nodeOf(BlockEnum.Start)
    useGraphActions().addNodeAfter(BlockEnum.Iteration, start.id)
    const anchor = nodeOf(BlockEnum.IterationStart)
    const wrapper = await mountMenu(NodeContextMenu, {
      props: { x: 12, y: 24, nodeId: anchor.id },
    })

    expect(item(wrapper, '更改节点').attributes('disabled')).toBeDefined()
    expect(item(wrapper, '拷贝').attributes('disabled')).toBeDefined()
    expect(item(wrapper, '复制').attributes('disabled')).toBeDefined()
    expect(item(wrapper, '删除').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('边未选中时删除无效；选中后删除该边', async () => {
    const workflow = useWorkflowStore()
    const edge = workflow.edges[0]!
    const idle = await mountMenu(EdgeContextMenu, { props: { x: 8, y: 16, edgeId: edge.id } })

    await item(idle, '删除').trigger('click')
    expect(workflow.edges.some((item) => item.id === edge.id)).toBe(true)
    expect(idle.emitted('close')).toBeUndefined()
    idle.unmount()

    useGraphActions().selectEdge(edge.id)
    const selected = await mountMenu(EdgeContextMenu, { props: { x: 8, y: 16, edgeId: edge.id } })
    await item(selected, '删除').trigger('click')

    expect(workflow.edges.some((item) => item.id === edge.id)).toBe(false)
    expect(selected.emitted('close')).toHaveLength(1)
    selected.unmount()
  })

  it('画布菜单：添加节点打开 on-pane 选择器；无剪贴板时粘贴禁用', async () => {
    const canvas = useCanvasStore()
    const wrapper = await mountMenu(PaneContextMenu, {
      props: { x: 40, y: 80, flowX: 120, flowY: 160 },
    })

    expect(item(wrapper, '粘贴到这里').attributes('disabled')).toBeDefined()

    await item(wrapper, '添加节点').trigger('click')
    expect(canvas.selector.open).toBe(true)
    expect(canvas.selector.mode).toBe('on-pane')
    expect(canvas.selector.flowX).toBe(120)
    expect(canvas.selector.flowY).toBe(160)
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('画布菜单：添加注释进入放置态，锚点是点击坐标而非右键坐标', async () => {
    const canvas = useCanvasStore()
    const wrapper = await mountMenu(PaneContextMenu, {
      props: { x: 40, y: 80, flowX: 120, flowY: 160 },
    })

    await item(wrapper, '添加注释').trigger('click', { clientX: 210, clientY: 260 })
    expect(canvas.candidate).toEqual({ type: BlockEnum.Note, x: 210, y: 260 })
    wrapper.unmount()
  })

  it('多选菜单：少于两个节点时对齐禁用；两个节点顶部对齐后 y 相同', async () => {
    const workflow = useWorkflowStore()
    const start = nodeOf(BlockEnum.Start)
    const llm = nodeOf(BlockEnum.LLM)
    const single = await mountMenu(SelectionContextMenu, { props: { x: 8, y: 16 } })
    expect(item(single, '顶部对齐').attributes('disabled')).toBeDefined()
    single.unmount()

    workflow.setGraph(
      presentGraph({
        ...workflow.graph,
        nodes: workflow.nodes.map((node) => {
          if (node.id === start.id) return { ...node, selected: true, position: { x: 80, y: 100 } }
          if (node.id === llm.id) return { ...node, selected: true, position: { x: 380, y: 220 } }
          return { ...node, selected: false }
        }),
      }),
    )

    const wrapper = await mountMenu(SelectionContextMenu, { props: { x: 8, y: 16 } })
    expect(item(wrapper, '顶部对齐').attributes('disabled')).toBeUndefined()
    await item(wrapper, '顶部对齐').trigger('click')

    const aligned = workflow.nodes.filter((node) => node.id === start.id || node.id === llm.id)
    expect(aligned).toHaveLength(2)
    expect(aligned[0]?.position.y).toBe(aligned[1]?.position.y)
    expect(aligned[0]?.position.y).toBe(100)
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('点菜单外侧会 close', async () => {
    const wrapper = await mountMenu(PaneContextMenu, {
      props: { x: 40, y: 80, flowX: 120, flowY: 160 },
    })
    expect(wrapper.get('[data-context-menu]').isVisible()).toBe(true)

    clickOutside()
    await flushLayer()

    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })
})

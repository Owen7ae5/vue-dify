import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import {
  RESERVED_CANVAS_WIDTH,
  panePx,
  NODE_PANEL_MIN_WIDTH,
} from '@mg/worker-flow-core/domain/chrome'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import EditorDock from '../EditorDock.vue'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useUiStore: ReturnType<typeof withEditorStores>['use']['useUiStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
let mountWith: ReturnType<typeof withEditorStores>['use']['mountWith']
type SplitterVm = {
  $emit: (event: 'resize' | 'resizeEnd', index: number, sizes: number[]) => void
}

function emitSplitter(
  wrapper: ReturnType<typeof mountWith>,
  event: 'resize' | 'resizeEnd',
  sizes: number[],
) {
  const splitter = wrapper.getComponent({ name: 'ElSplitter' })
  ;(splitter.vm as SplitterVm).$emit(event, 0, sizes)
}

describe('EditorDock 接线', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useWorkflowStore,
      useUiStore,
      useGraphActions,
      mountWith,
      dispose: disposeStores,
    } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('选中节点后出现节点栏，打开变量后出现固定槽', async () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const actions = useGraphActions()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()

    const wrapper = mountWith(EditorDock)
    expect(wrapper.find('.el-splitter').exists()).toBe(false)
    expect(wrapper.find('[data-node-panel]').exists()).toBe(false)

    actions.selectNode(start!.id)
    await flushPromises()
    expect(wrapper.find('[data-node-panel]').exists()).toBe(true)
    expect(wrapper.find('[data-chrome-slot]').exists()).toBe(false)

    ui.toggleVariablesOpen()
    await flushPromises()
    expect(wrapper.find('[data-node-panel]').exists()).toBe(true)
    expect(wrapper.find('[data-chrome-slot]').exists()).toBe(true)
    expect(wrapper.find('[data-variables-panel]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('拖栏 resize 时 dockOffset 跟手，松手才记住栏宽', async () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()

    const wrapper = mountWith(EditorDock)
    useGraphActions().selectNode(start!.id)
    await flushPromises()

    emitSplitter(wrapper, 'resize', [560, 720])
    await flushPromises()
    expect(ui.nodePanelWidth).toBe(400)
    expect(ui.dockOffset).toBe(720)

    emitSplitter(wrapper, 'resizeEnd', [560, 720])
    await flushPromises()
    expect(ui.nodePanelWidth).toBe(720)
    expect(ui.dockOffset).toBe(720)
    wrapper.unmount()
  })

  it('节点栏和占位栏都写像素宽，不写 30%', async () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()

    const wrapper = mountWith(EditorDock)
    useGraphActions().selectNode(start!.id)
    ui.setEditorViewportWidth(2000)
    await flushPromises()

    const panes = wrapper.findAllComponents({ name: 'ElSplitterPanel' })
    expect(panes[0]?.props('min')).toBe(panePx(RESERVED_CANVAS_WIDTH))
    expect(panes[1]?.props('min')).toBe(panePx(NODE_PANEL_MIN_WIDTH))
    expect(panes[1]?.props('max')).toBe(panePx(ui.dockPanes.max))
    expect(String(panes[0]?.props('min'))).not.toContain('%')
    expect(ui.dockPanes.max).toBe(2000 - RESERVED_CANVAS_WIDTH)
    wrapper.unmount()
  })

  it('窄屏占位栏不写 min=0px，避免 ElSplitter 禁用拖条', async () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()

    const wrapper = mountWith(EditorDock)
    useGraphActions().selectNode(start!.id)
    ui.toggleVariablesOpen()
    ui.setEditorViewportWidth(500)
    await flushPromises()

    expect(ui.dockPanes.canvas).toBe(0)
    expect(ui.dockPanes.spacer).toBe(0)
    const panes = wrapper.findAllComponents({ name: 'ElSplitterPanel' })
    expect(panes[0]?.props('min')).toBeUndefined()
    expect(panes[1]?.props('size')).toBe(panePx(NODE_PANEL_MIN_WIDTH))
    wrapper.unmount()
  })

  it('视口缩到小于栏宽再放大，节点栏回到用户拖过的像素宽', async () => {
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()

    const wrapper = mountWith(EditorDock)
    useGraphActions().selectNode(start!.id)
    ui.setEditorViewportWidth(2000)
    ui.setNodePanelWidth(1400, 2000, false)
    await flushPromises()

    ui.setEditorViewportWidth(500)
    await flushPromises()
    expect(ui.dockPanes.node).toBe(NODE_PANEL_MIN_WIDTH)

    ui.setEditorViewportWidth(2000)
    await flushPromises()
    expect(ui.dockPanes.node).toBe(1400)
    const panes = wrapper.findAllComponents({ name: 'ElSplitterPanel' })
    expect(panes[0]?.props('size')).toBe(panePx(600))
    expect(panes[1]?.props('size')).toBe(panePx(1400))
    wrapper.unmount()
  })

  it('视口变化结束后重挂 Splitter，清掉内部卡住的 size', async () => {
    vi.useFakeTimers()
    const workflow = useWorkflowStore()
    const ui = useUiStore()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()

    const wrapper = mountWith(EditorDock)
    useGraphActions().selectNode(start!.id)
    await flushPromises()
    const epoch = Number(wrapper.get('[data-editor-dock]').attributes('data-splitter-epoch'))

    ui.setEditorViewportWidth(400)
    await flushPromises()
    vi.advanceTimersByTime(80)
    await flushPromises()
    const afterShrink = Number(wrapper.get('[data-editor-dock]').attributes('data-splitter-epoch'))
    expect(afterShrink).toBeGreaterThan(epoch)

    ui.setEditorViewportWidth(2000)
    await flushPromises()
    vi.advanceTimersByTime(80)
    await flushPromises()
    const afterGrow = Number(wrapper.get('[data-editor-dock]').attributes('data-splitter-epoch'))
    expect(afterGrow).toBeGreaterThan(afterShrink)
    expect(wrapper.find('[data-editor-splitter]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('高度被压到 0 再恢复时重挂 Splitter', async () => {
    let notifyDock: ResizeObserverCallback | undefined
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          notifyDock ??= cb
        }
        observe() {
          return undefined
        }
        disconnect() {
          return undefined
        }
        unobserve() {
          return undefined
        }
      },
    )

    const workflow = useWorkflowStore()
    const start = workflow.nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()

    const wrapper = mountWith(EditorDock)
    useGraphActions().selectNode(start!.id)
    await flushPromises()

    const overlay = wrapper.get('[data-editor-dock]').element
    const width = 1280
    let height = 720
    Object.defineProperty(overlay, 'clientWidth', {
      configurable: true,
      get: () => width,
    })
    Object.defineProperty(overlay, 'clientHeight', {
      configurable: true,
      get: () => height,
    })

    notifyDock?.([] as unknown as ResizeObserverEntry[], {} as ResizeObserver)
    await flushPromises()
    const afterLayout = Number(wrapper.get('[data-editor-dock]').attributes('data-splitter-epoch'))

    height = 0
    notifyDock?.([] as unknown as ResizeObserverEntry[], {} as ResizeObserver)
    await flushPromises()
    expect(Number(wrapper.get('[data-editor-dock]').attributes('data-splitter-epoch'))).toBe(
      afterLayout,
    )

    height = 720
    notifyDock?.([] as unknown as ResizeObserverEntry[], {} as ResizeObserver)
    await flushPromises()
    expect(
      Number(wrapper.get('[data-editor-dock]').attributes('data-splitter-epoch')),
    ).toBeGreaterThan(afterLayout)
    expect(wrapper.find('[data-editor-splitter]').exists()).toBe(true)

    wrapper.unmount()
    vi.unstubAllGlobals()
  })
})

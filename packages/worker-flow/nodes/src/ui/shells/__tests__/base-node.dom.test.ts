import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import { AppMode, BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { CommonNodeType } from '@mg/worker-flow-core/types/workflow'
import { BaseNode } from '../index'
import {
  EXAMPLE_DSL,
  type NodeGraphActions,
  withNodeHarness,
  type NodeTestProvides,
} from '../../test/harness'

let useWorkflowStore: ReturnType<typeof withNodeHarness>['use']['useWorkflowStore']
let useWorkflowMetaStore: ReturnType<typeof withNodeHarness>['use']['useWorkflowMetaStore']
let useCanvasStore: ReturnType<typeof withNodeHarness>['use']['useCanvasStore']
let useUiStore: ReturnType<typeof withNodeHarness>['use']['useUiStore']
let useGraphActions: ReturnType<typeof withNodeHarness>['use']['useGraphActions']
let mountWith: ReturnType<typeof withNodeHarness>['use']['mountWith']

let graphActions: NodeGraphActions
let editorProvides: NodeTestProvides

const HANDLE_STUB = {
  name: 'Handle',
  inheritAttrs: false,
  props: ['id', 'type', 'position'],
  template:
    '<div class="vue-flow__handle" :class="$attrs.class" :data-handleid="id" :data-handletype="type" />',
}

vi.mock('@vue-flow/core', async (importOriginal) => ({
  ...(await importOriginal()),
  useVueFlow: () => ({
    endConnection: () => undefined,
    nodesSelectionActive: { value: false },
  }),
}))

function nodeOf(type: BlockEnum) {
  const node = useWorkflowStore().nodes.find((item) => item.data.type === type)
  expect(node, `画布上要有 ${type}，否则壳测试空跑`).toBeTruthy()
  return node as { id: string; data: CommonNodeType }
}

function place(type: BlockEnum) {
  const workflow = useWorkflowStore()
  const before = new Set(workflow.nodes.map((item) => item.id))
  const meta = useWorkflowMetaStore()
  if (type === BlockEnum.Answer) meta.setAppMode(AppMode.AdvancedChat)
  graphActions.addNodeAt(type, { x: 400, y: 180 })
  const node = workflow.nodes.find((item) => !before.has(item.id))
  expect(node, `必须能放下 ${type}`).toBeTruthy()
  return node as { id: string; data: CommonNodeType }
}

function mountBase(node: { id: string; data: CommonNodeType; parentNodeId?: string }) {
  return mountWith(BaseNode, {
    props: { id: node.id, data: node.data, parentNodeId: node.parentNodeId },
    global: { provide: editorProvides, stubs: { Handle: HANDLE_STUB } },
  })
}

function ports(wrapper: ReturnType<typeof mountWith>, type: 'source' | 'target') {
  return wrapper.findAll('.vue-flow__handle').filter((handle) => {
    if (handle.classes().includes('add-node-btn__handle')) return false
    return handle.attributes('data-handletype') === type
  })
}

describe('BaseNode 壳', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    const ctx = withNodeHarness()
    ;({
      useWorkflowStore,
      useWorkflowMetaStore,
      useCanvasStore,
      useUiStore,
      useGraphActions,
      mountWith,
      dispose: disposeStores,
    } = ctx.use)
    graphActions = useGraphActions()
    editorProvides = ctx.provides
    graphActions.importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('Start 不渲染入口句柄，body 显示输入变量行', async () => {
    const wrapper = mountBase(nodeOf(BlockEnum.Start))
    // body 是异步组件：vite 惰性 transform 不在 flushPromises 的 microtask 窗口内
    await vi.waitFor(() => expect(wrapper.findAll('.start-body__row').length).toBeGreaterThan(0))

    expect(ports(wrapper, 'target')).toHaveLength(0)
    expect(ports(wrapper, 'source').length).toBeGreaterThan(0)
    const rows = wrapper.findAll('.start-body__row')
    expect(rows[0]!.text()).toContain('query')
    expect(rows[0]!.text()).toContain('REQUIRED')
    expect(rows[0]!.find('.input-var-type-icon').exists()).toBe(true)
    expect(wrapper.find('.base-node__chip').exists()).toBe(false)
    expect(wrapper.find('.base-node__issue').exists()).toBe(false)
    wrapper.unmount()
  })

  it('End 不渲染出口句柄，无有效引用时 body 为空', async () => {
    const wrapper = mountBase(place(BlockEnum.End))
    await flushPromises()

    expect(ports(wrapper, 'source')).toHaveLength(0)
    expect(ports(wrapper, 'target').length).toBeGreaterThan(0)
    expect(wrapper.find('.end-body').exists()).toBe(false)
    wrapper.unmount()
  })

  it('End 显示的是被引用的上游变量标签，而非输出名本身', async () => {
    const end = nodeOf(BlockEnum.End)
    const llm = nodeOf(BlockEnum.LLM)
    // updateNodeData 会换新 data 对象，挂载前要重新读 live 引用
    graphActions.updateNodeData(end.id, {
      outputs: [
        { variable: 'ignored_name', value_selector: [llm.id, 'text'] },
        { variable: 'empty_ref', value_selector: [] },
      ],
    })
    const live = useWorkflowStore().nodes.find((item) => item.id === end.id)!
    const wrapper = mountBase({ id: live.id, data: live.data })
    await vi.waitFor(() => expect(wrapper.findAll('.variable-label-in-node')).toHaveLength(1))

    const label = wrapper.get('.variable-label-in-node')
    expect(label.text()).toContain('text')
    expect(label.text()).toContain('LLM')
    expect(label.text()).not.toContain('ignored_name')
    wrapper.unmount()
  })

  it('Answer 是 isEnd 但仍渲染出口句柄（与 noOutgoing 正交）', () => {
    const wrapper = mountBase(place(BlockEnum.Answer))

    expect(ports(wrapper, 'source').length).toBeGreaterThan(0)
    expect(ports(wrapper, 'target').length).toBeGreaterThan(0)
    wrapper.unmount()
  })

  it('IfElse 按分支渲染句柄与标签，preview 为 none', () => {
    const wrapper = mountBase(place(BlockEnum.IfElse))

    expect(wrapper.get('.base-node').classes()).toContain('base-node--branch')
    expect(wrapper.findAll('.base-node__branch-row > span').map((row) => row.text())).toEqual([
      'IF',
      'ELSE',
    ])
    expect(ports(wrapper, 'source')).toHaveLength(2)
    expect(wrapper.find('.base-node__body').exists()).toBe(false)
    wrapper.unmount()
  })

  it('LLM 渲染 text preview', () => {
    const wrapper = mountBase(nodeOf(BlockEnum.LLM))

    expect(wrapper.get('.base-node__body').text()).toContain('你是一个助手')
    expect(ports(wrapper, 'source').length).toBeGreaterThan(0)
    expect(ports(wrapper, 'target').length).toBeGreaterThan(0)
    wrapper.unmount()
  })

  it('超长标题和描述单独成行，徽标仍跟在标题旁', () => {
    const node = nodeOf(BlockEnum.LLM)
    const long = '2'.repeat(80)
    const wrapper = mountBase({
      ...node,
      data: { ...node.data, title: long, desc: long },
    })

    expect(wrapper.get('.base-node__title').text()).toBe(long)
    expect(wrapper.get('.base-node__desc').text()).toBe(long)
    expect(wrapper.find('.base-node__header .base-node__desc').exists()).toBe(false)
    expect(wrapper.find('.base-node__issue').exists()).toBe(true)
    wrapper.unmount()
  })

  it('节点配置有 error 时显示红色徽标', () => {
    const wrapper = mountBase(nodeOf(BlockEnum.LLM))

    const badge = wrapper.get('.base-node__issue')
    expect(badge.classes()).toContain('base-node__issue--error')
    expect(badge.attributes('title')).toBe('请选择模型')
    wrapper.unmount()
  })

  it('图级 warning 显示橙色徽标', () => {
    const wrapper = mountBase(place(BlockEnum.Code))

    const badge = wrapper.get('.base-node__issue')
    expect(badge.classes()).toContain('base-node__issue--warning')
    expect(badge.attributes('title')).toBe('此节点尚未连接到其他节点')
    wrapper.unmount()
  })

  it('点更多会把 Click 对齐到该节点并关面板', async () => {
    const start = nodeOf(BlockEnum.Start)
    const llm = nodeOf(BlockEnum.LLM)
    const canvas = useCanvasStore()
    const ui = useUiStore()
    graphActions.selectNode(start.id)
    const wrapper = mountBase(llm)

    await wrapper.get('[aria-label="更多"]').trigger('click')

    expect(canvas.clickedNodeId).toBe(llm.id)
    expect(ui.panelOpen).toBe(false)
    expect(canvas.nodeMenu?.nodeId).toBe(llm.id)
    wrapper.unmount()
  })

  it('点击后选中该节点', async () => {
    const node = nodeOf(BlockEnum.LLM)
    const wrapper = mountBase(node)
    const canvas = useCanvasStore()
    const ui = useUiStore()

    await wrapper.get('.base-node').trigger('click')

    expect(ui.selectedNodeId).toBe(node.id)
    expect(canvas.isClickedNode(node.id)).toBe(true)
    expect(ui.panelOpen).toBe(true)
    wrapper.unmount()
  })

  it('ResizeObserver 把测到的高度写回节点', async () => {
    let notify: ResizeObserverCallback = () => undefined
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          notify = cb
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
    const node = nodeOf(BlockEnum.LLM)
    const beforeHeight = workflow.nodes.find((item) => item.id === node.id)?.height
    const wrapper = mountBase(node)
    await nextTick()
    expect(workflow.nodes.find((item) => item.id === node.id)?.height).toBe(beforeHeight)

    Object.defineProperty(wrapper.get('.base-node').element, 'offsetHeight', {
      configurable: true,
      value: 128,
    })
    notify([] as unknown as ResizeObserverEntry[], {} as ResizeObserver)
    await nextTick()

    const live = workflow.nodes.find((item) => item.id === node.id)
    expect(live?.height).toBe(128)
    expect(live?.style).toMatchObject({ height: '128px' })

    wrapper.unmount()
    vi.unstubAllGlobals()
  })

  it('容器内量高就地撑开父盒，不替换 nodes 数组', async () => {
    let notify: ResizeObserverCallback = () => undefined
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          notify = cb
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
    const before = new Set(workflow.nodes.map((item) => item.id))
    graphActions.addNodeAt(BlockEnum.Loop, { x: 400, y: 180 })
    const loop = workflow.nodes.find(
      (item) => !before.has(item.id) && item.data.type === BlockEnum.Loop,
    )
    expect(loop).toBeTruthy()
    const start = workflow.nodes.find(
      (item) => item.parentNode === loop!.id && item.data.type === BlockEnum.LoopStart,
    )
    expect(start).toBeTruthy()
    graphActions.addNodeAfter(BlockEnum.Code, start!.id)
    const code = workflow.nodes.find(
      (item) => item.parentNode === loop!.id && item.data.type === BlockEnum.Code,
    )
    expect(code).toBeTruthy()

    const nodesRef = workflow.nodes
    const liveLoop = workflow.nodes.find((item) => item.id === loop!.id)
    const prevParentHeight = liveLoop?.height ?? 0
    const wrapper = mountBase({
      id: code!.id,
      data: code!.data,
      parentNodeId: loop!.id,
    })
    await nextTick()

    Object.defineProperty(wrapper.get('.base-node').element, 'offsetHeight', {
      configurable: true,
      value: prevParentHeight + 200,
    })
    notify([] as unknown as ResizeObserverEntry[], {} as ResizeObserver)
    await nextTick()

    expect(workflow.nodes).toBe(nodesRef)
    expect(workflow.nodes.find((item) => item.id === code!.id)?.height).toBe(prevParentHeight + 200)
    expect(workflow.nodes.find((item) => item.id === loop!.id)?.height).toBeGreaterThan(
      prevParentHeight,
    )

    wrapper.unmount()
    vi.unstubAllGlobals()
  })
})

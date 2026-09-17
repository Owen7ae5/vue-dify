import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { CommonNodeType } from '@mg/worker-flow-core/types/workflow'
import { ContainerNode } from '../index'
import {
  EXAMPLE_DSL,
  type NodeGraphActions,
  withNodeHarness,
  type NodeTestProvides,
} from '../../test/harness'

let useWorkflowStore: ReturnType<typeof withNodeHarness>['use']['useWorkflowStore']
let useGraphActions: ReturnType<typeof withNodeHarness>['use']['useGraphActions']
let mountWith: ReturnType<typeof withNodeHarness>['use']['mountWith']

let graphActions: NodeGraphActions
let editorProvides: NodeTestProvides

vi.mock('@vue-flow/core', async (importOriginal) => ({
  ...(await importOriginal()),
  useVueFlow: () => ({
    updateNode: vi.fn(),
    endConnection: () => undefined,
    nodesSelectionActive: { value: false },
  }),
}))

const HANDLE_STUB = {
  name: 'Handle',
  inheritAttrs: false,
  props: ['id', 'type', 'position'],
  template:
    '<div class="vue-flow__handle" :class="$attrs.class" :data-handleid="id" :data-handletype="type" />',
}

function mountContainer(node: { id: string; data: CommonNodeType }) {
  return mountWith(ContainerNode, {
    props: { id: node.id, data: node.data },
    global: { provide: editorProvides, stubs: { Handle: HANDLE_STUB, ResizeHandle: true } },
  })
}

describe('ContainerNode 壳', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    const ctx = withNodeHarness()
    ;({ useWorkflowStore, useGraphActions, mountWith, dispose: disposeStores } = ctx.use)
    graphActions = useGraphActions()
    editorProvides = ctx.provides
    graphActions.importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('超长标题和描述单独成行，徽标仍跟在标题旁', () => {
    const canvas = useWorkflowStore()
    const before = new Set(canvas.nodes.map((node) => node.id))
    graphActions.addNodeAt(BlockEnum.Loop, { x: 400, y: 180 })
    const loop = canvas.nodes.find(
      (node) => !before.has(node.id) && node.data.type === BlockEnum.Loop,
    )
    expect(loop).toBeTruthy()
    const long = '1'.repeat(80)
    const wrapper = mountContainer({
      id: loop!.id,
      data: { ...loop!.data, title: long, desc: long },
    })

    expect(wrapper.get('.container-node__title').text()).toBe(long)
    expect(wrapper.get('.container-node__desc').text()).toBe(long)
    expect(wrapper.find('.container-node__header .container-node__desc').exists()).toBe(false)
    wrapper.unmount()
  })

  it('迭代配置错误时显示红色徽标', () => {
    const canvas = useWorkflowStore()
    const before = new Set(canvas.nodes.map((node) => node.id))
    graphActions.addNodeAt(BlockEnum.Iteration, { x: 400, y: 180 })
    const iter = canvas.nodes.find(
      (node) => !before.has(node.id) && node.data.type === BlockEnum.Iteration,
    )
    expect(iter).toBeTruthy()

    const wrapper = mountContainer({ id: iter!.id, data: iter!.data })
    const badge = wrapper.get('.container-node__issue')
    expect(badge.classes()).toContain('container-node__issue--error')
    expect(badge.attributes('title')).toBe('请设置迭代变量')
    wrapper.unmount()
  })
})

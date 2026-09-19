import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { defineAsyncComponent, nextTick } from 'vue'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { NodeByType } from '@mg/worker-flow-core/types/workflow'
import { NoteNode } from '../index'
import {
  EXAMPLE_DSL,
  type NodeGraphActions,
  withNodeHarness,
  type NodeTestProvides,
} from '../../test/harness'

let useWorkflowStore: ReturnType<typeof withNodeHarness>['use']['useWorkflowStore']
let useCanvasStore: ReturnType<typeof withNodeHarness>['use']['useCanvasStore']
let useUiStore: ReturnType<typeof withNodeHarness>['use']['useUiStore']
let useGraphActions: ReturnType<typeof withNodeHarness>['use']['useGraphActions']
let mountWith: ReturnType<typeof withNodeHarness>['use']['mountWith']

const NoteEditorStub = {
  name: 'NoteEditor',
  props: ['value', 'active', 'placeholder'],
  emits: ['change', 'focus', 'blur'],
  methods: {
    beginEdit() {
      return
    },
  },
  template: '<div class="note-editor-stub" :data-active="String(active)" />',
}

const NOTE_STUBS = {
  NoteEditorSession: {
    name: 'NoteEditorSession',
    props: ['id', 'value', 'color', 'selected'],
    emits: ['color', 'change', 'focus', 'blur'],
    methods: {
      beginEdit() {
        return
      },
    },
    components: { NoteEditor: NoteEditorStub },
    template:
      '<div class="note-editor-session"><div class="note-toolbar" /><div class="note-editor-session__body-wrap nodrag nopan nowheel" data-note-edit><NoteEditor @blur="$emit(\'blur\', $event)" /></div></div>',
  },
  NoteToolbar: {
    name: 'NoteToolbar',
    props: ['nodeId', 'color'],
    emits: ['color', 'edit'],
    template:
      '<div class="note-toolbar"><button type="button" class="note-toolbar-edit" @click="$emit(\'edit\')" /></div>',
  },
  ResizeHandle: { template: '<div data-resize-handle />' },
}

const INSIDE = { clientX: 40, clientY: 40 }
const DRAG = { clientX: 80, clientY: 80 }

let graphActions: NodeGraphActions
let editorProvides: NodeTestProvides

function stubRootRect(wrapper: ReturnType<typeof mountWith>) {
  const root = wrapper.get('.note-node').element as HTMLElement
  root.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 240,
      bottom: 98,
      width: 240,
      height: 98,
      toJSON() {
        return this
      },
    }) as DOMRect
}

function placeNote() {
  const actions = graphActions
  const workflow = useWorkflowStore()
  actions.addNoteAt({ x: 80, y: 80 })
  const node = workflow.nodes.find((item) => item.data.type === BlockEnum.Note)
  expect(node, '必须能往画布上放下注释，否则切换测试空跑').toBeTruthy()
  return node as { id: string; data: NodeByType[typeof BlockEnum.Note] }
}

async function mountNote(node: { id: string; data: NodeByType[typeof BlockEnum.Note] }) {
  const wrapper = mountWith(NoteNode, {
    props: { id: node.id, data: node.data },
    global: { provide: editorProvides, stubs: NOTE_STUBS },
  })
  stubRootRect(wrapper)
  await flushPromises()
  return wrapper
}

async function pointerClick(
  wrapper: ReturnType<typeof mountWith>,
  selector: string,
  point: { clientX: number; clientY: number },
) {
  const target = wrapper.get(selector)
  await target.trigger('pointerdown', point)
  await target.trigger('pointerup', point)
  await target.trigger('click', point)
  await nextTick()
  await flushPromises()
}

type EditorStub = {
  $emit: (event: 'blur', payload: { relatedTarget: EventTarget | null }) => void
}

function emitEditorBlur(wrapper: ReturnType<typeof mountWith>, relatedTarget: EventTarget | null) {
  const editor = wrapper.getComponent({ name: 'NoteEditor' })
  ;(editor.vm as EditorStub).$emit('blur', { relatedTarget })
}

describe('NoteNode 只读↔编辑切换', () => {
  let disposeStores: (() => void) | undefined
  beforeAll(async () => {
    // NoteNode 里 defineAsyncComponent 会拉 Lexical；不先等 chunk，拆 happy-dom 后会 EnvironmentTeardownError。
    await import('../NoteEditorSession.vue')
  })
  beforeEach(() => {
    const ctx = withNodeHarness()
    ;({
      useWorkflowStore,
      useCanvasStore,
      useUiStore,
      mountWith,
      useGraphActions,
      dispose: disposeStores,
    } = ctx.use)
    graphActions = useGraphActions()
    editorProvides = ctx.provides
    graphActions.importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('添加后立刻画出便笺，不进入编辑', async () => {
    const node = placeNote()
    const wrapper = await mountNote(node)
    const canvas = useCanvasStore()
    await flushPromises()

    expect(canvas.isClickedNode(node.id)).toBe(true)
    expect(wrapper.get('.note-node').classes()).toContain('note-node--selected')
    expect(wrapper.get('.note-node').classes()).not.toContain('note-node--editing')
    expect(wrapper.get('.note-node__body-wrap').classes()).not.toContain('nodrag')
    expect(wrapper.get('.note-node__readonly--placeholder').text()).toBe('输入注释...')
    expect(wrapper.get('.note-node__author').text()).toBe('作者')
    expect(wrapper.find('.note-toolbar').exists()).toBe(true)
  })

  it('已选中其它节点时，拖注释不换 Click；只有单击才选中', async () => {
    const node = placeNote()
    const actions = graphActions
    const start = useWorkflowStore().nodes.find((item) => item.data.type === BlockEnum.Start)
    expect(start, '示例图必须有 Start').toBeTruthy()
    actions.selectNode(start!.id)

    const wrapper = await mountNote(node)
    const canvas = useCanvasStore()
    const ui = useUiStore()
    expect(canvas.isClickedNode(start!.id)).toBe(true)
    expect(canvas.isClickedNode(node.id)).toBe(false)

    await wrapper.get('.note-node__readonly').trigger('pointerdown', INSIDE)
    await nextTick()
    expect(canvas.isClickedNode(start!.id)).toBe(true)
    expect(canvas.isClickedNode(node.id)).toBe(false)

    await wrapper.get('.note-node__readonly').trigger('pointerdown', INSIDE)
    await wrapper.get('.note-node__readonly').trigger('pointerup', DRAG)
    await nextTick()
    expect(canvas.isClickedNode(start!.id)).toBe(true)
    expect(canvas.isClickedNode(node.id)).toBe(false)
    expect(wrapper.get('.note-node').classes()).not.toContain('note-node--selected')

    await wrapper.get('.note-node__readonly').trigger('pointerdown', INSIDE)
    await wrapper.get('.note-node__readonly').trigger('pointerup', INSIDE)
    await nextTick()
    expect(canvas.isClickedNode(node.id)).toBe(true)
    expect(ui.suppressPaneClick).toBe(true)
    expect(wrapper.get('.note-node').classes()).toContain('note-node--selected')
    expect(wrapper.get('.note-node').classes()).not.toContain('note-node--editing')
  })

  it('先选中其它节点再新增注释，进入编辑后注释仍在图上', async () => {
    const actions = graphActions
    const workflow = useWorkflowStore()
    const start = workflow.nodes.find((item) => item.data.type === BlockEnum.Start)
    expect(start, '示例图必须有 Start').toBeTruthy()
    actions.selectNode(start!.id)

    const node = placeNote()
    const wrapper = await mountNote(node)

    expect(wrapper.get('.note-node').classes()).toContain('note-node--selected')
    await pointerClick(wrapper, '.note-node__readonly', INSIDE)
    expect(wrapper.get('.note-node').classes()).toContain('note-node--editing')
    expect(workflow.nodes.some((item) => item.id === node.id)).toBe(true)
  })

  it('已选中后再静点内容区，进入编辑', async () => {
    const node = placeNote()
    const wrapper = await mountNote(node)

    expect(wrapper.get('.note-node').classes()).not.toContain('note-node--editing')

    await pointerClick(wrapper, '.note-node__readonly', INSIDE)
    expect(wrapper.get('.note-node').classes()).toContain('note-node--editing')
    expect(wrapper.get('.note-editor-session__body-wrap').classes()).toContain('nodrag')
  })

  it('点色条、作者或卡片边距，保持只读', async () => {
    const node = placeNote()
    const wrapper = await mountNote(node)

    await pointerClick(wrapper, '.note-node__stripe', INSIDE)
    expect(wrapper.get('.note-node').classes()).toContain('note-node--selected')
    expect(wrapper.get('.note-node').classes()).not.toContain('note-node--editing')

    await pointerClick(wrapper, '.note-node__author', INSIDE)
    expect(wrapper.get('.note-node').classes()).not.toContain('note-node--editing')

    const root = wrapper.get('.note-node')
    await root.trigger('pointerdown', INSIDE)
    await root.trigger('click', INSIDE)
    await nextTick()
    expect(wrapper.get('.note-node').classes()).not.toContain('note-node--editing')

    await root.trigger('pointerdown', INSIDE)
    await root.trigger('click', DRAG)
    await nextTick()
    expect(wrapper.get('.note-node').classes()).not.toContain('note-node--editing')
  })

  it('工具栏 edit 进入编辑；取消选中退出', async () => {
    const node = placeNote()
    const wrapper = await mountNote(node)
    const actions = graphActions

    await wrapper.get('.note-toolbar-edit').trigger('click')
    await nextTick()
    await flushPromises()
    expect(wrapper.get('.note-node').classes()).toContain('note-node--editing')

    actions.selectNode(null)
    await nextTick()
    expect(wrapper.get('.note-node').classes()).not.toContain('note-node--editing')
    expect(wrapper.find('.note-toolbar').exists()).toBe(false)
  })

  it('编辑器失焦且焦点不在工具栏时退出编辑', async () => {
    const node = placeNote()
    const wrapper = await mountNote(node)

    await pointerClick(wrapper, '.note-node__readonly', INSIDE)
    expect(wrapper.get('.note-node').classes()).toContain('note-node--editing')

    emitEditorBlur(wrapper, wrapper.get('.note-toolbar').element)
    await nextTick()
    expect(wrapper.get('.note-node').classes()).toContain('note-node--editing')

    const popover = document.createElement('div')
    popover.setAttribute('data-popover', '')
    const item = document.createElement('button')
    item.type = 'button'
    popover.append(item)
    document.body.append(popover)

    emitEditorBlur(wrapper, item)
    await nextTick()
    expect(wrapper.get('.note-node').classes()).toContain('note-node--editing')

    item.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    emitEditorBlur(wrapper, null)
    await nextTick()
    expect(wrapper.get('.note-node').classes()).toContain('note-node--editing')

    popover.remove()
    emitEditorBlur(wrapper, null)
    await nextTick()
    expect(wrapper.get('.note-node').classes()).not.toContain('note-node--editing')
  })

  it('只读态不挂载编辑器，进入编辑才挂', async () => {
    const node = placeNote()
    const wrapper = await mountNote(node)

    expect(wrapper.findComponent({ name: 'NoteEditorSession' }).exists()).toBe(false)
    expect(wrapper.find('.note-node__readonly').exists()).toBe(true)

    await pointerClick(wrapper, '.note-node__readonly', INSIDE)
    expect(wrapper.findComponent({ name: 'NoteEditorSession' }).exists()).toBe(true)
    expect(wrapper.find('.note-node__readonly').exists()).toBe(false)
  })

  it('异步会话未挂上时仍显示只读内容，避免进编辑闪空', async () => {
    const node = placeNote()
    const wrapper = mountWith(NoteNode, {
      props: { id: node.id, data: node.data },
      global: {
        provide: editorProvides,
        stubs: {
          ...NOTE_STUBS,
          NoteEditorSession: defineAsyncComponent(() => new Promise(() => undefined)),
        },
      },
    })
    stubRootRect(wrapper)
    await flushPromises()

    await pointerClick(wrapper, '.note-node__readonly', INSIDE)
    expect(wrapper.get('.note-node').classes()).toContain('note-node--editing')
    expect(wrapper.find('.note-node__readonly').exists()).toBe(true)
    expect(wrapper.find('.note-toolbar').exists()).toBe(true)
    wrapper.unmount()
  })
})

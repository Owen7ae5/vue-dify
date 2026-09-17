import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { NoteColor } from '@mg/worker-flow-core/constants/workflow'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import NoteToolbar from '../NoteToolbar.vue'
import { EXAMPLE_DSL, withNodeHarness } from '../../test/harness'

/**
 * 只钉只读选中态的接线：颜色与「更多」。格式按钮依赖 Lexical，
 * 编辑态才挂 Provider，这里不测。
 */
describe('NoteToolbar 接线', () => {
  let harness: ReturnType<typeof withNodeHarness>

  beforeEach(() => {
    harness = withNodeHarness()
  })
  afterEach(() => {
    harness.use.dispose()
  })

  function mountToolbar(nodeId = 'note-1', color: string = NoteColor.blue, compact = true) {
    return harness.use.mountWith(NoteToolbar, {
      props: { nodeId, color, compact },
      attachTo: document.body,
    })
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

  function stubRect(el: HTMLElement) {
    el.getBoundingClientRect = () =>
      ({
        x: 10,
        y: 20,
        left: 10,
        top: 20,
        right: 34,
        bottom: 44,
        width: 24,
        height: 24,
        toJSON() {
          return this
        },
      }) as DOMRect
  }

  it('只读选中没有格式按钮，有颜色和更多，且靠右对齐', () => {
    const wrapper = mountToolbar()

    expect(wrapper.find('[aria-label="颜色"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="更多"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="加粗"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="字号"]').exists()).toBe(false)
    expect(wrapper.get('.note-toolbar').classes()).toContain('note-toolbar--compact')
    wrapper.unmount()
  })

  it('编辑态工具栏居中', () => {
    const wrapper = mountToolbar('note-1', NoteColor.blue, false)

    expect(wrapper.get('.note-toolbar').classes()).not.toContain('note-toolbar--compact')
    wrapper.unmount()
  })

  it('点色点会 emit color 并收起色板', async () => {
    const wrapper = mountToolbar()

    await wrapper.get('[aria-label="颜色"]').trigger('click', { button: 0 })
    await nextTick()
    expect(wrapper.find('.note-toolbar__palette').exists()).toBe(true)
    expect(wrapper.get('.note-toolbar__palette').element.closest('.note-toolbar')).toBeTruthy()

    await wrapper.findAll('.note-toolbar__dot')[1]!.trigger('click')
    await nextTick()

    expect(wrapper.emitted('color')?.[0]).toEqual([NoteColor.cyan])
    expect(wrapper.find('.note-toolbar__palette').exists()).toBe(false)
    wrapper.unmount()
  })

  it('色板是手册六色，没有重复紫和灰', async () => {
    const wrapper = mountToolbar()

    await wrapper.get('[aria-label="颜色"]').trigger('click', { button: 0 })
    await nextTick()
    const dots = wrapper.findAll('.note-toolbar__dot')
    expect(dots).toHaveLength(6)

    await dots[5]!.trigger('click')
    expect(wrapper.emitted('color')?.[0]).toEqual([NoteColor.violet])
    wrapper.unmount()
  })

  it('在色板外 pointerdown 会收起，点在色板上则保留', async () => {
    const wrapper = mountToolbar()

    await wrapper.get('[aria-label="颜色"]').trigger('click', { button: 0 })
    await nextTick()
    expect(wrapper.find('.note-toolbar__palette').exists()).toBe(true)

    wrapper
      .get('.note-toolbar__palette')
      .element.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }))
    await nextTick()
    expect(wrapper.find('.note-toolbar__palette').exists()).toBe(true)

    clickOutside()
    await nextTick()
    expect(wrapper.find('.note-toolbar__palette').exists()).toBe(false)
    wrapper.unmount()
  })

  it('点更多会打开该注释的节点菜单，并把 Click 对齐过来', async () => {
    const { useGraphActions, useWorkflowStore, useCanvasStore, useUiStore } = harness.use
    const actions = useGraphActions()
    actions.importYaml(EXAMPLE_DSL)
    const start = useWorkflowStore().nodes.find((node) => node.data.type === BlockEnum.Start)
    expect(start).toBeTruthy()
    actions.selectNode(start!.id)
    actions.addNoteAt({ x: 80, y: 80 })
    const note = useWorkflowStore().nodes.find((node) => node.data.type === BlockEnum.Note)
    expect(note).toBeTruthy()
    const canvas = useCanvasStore()
    const ui = useUiStore()
    const other = useWorkflowStore().nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(other).toBeTruthy()
    actions.selectNode(other!.id)

    const wrapper = mountToolbar(note!.id)
    stubRect(wrapper.get('[aria-label="更多"]').element as HTMLElement)

    await wrapper.get('[aria-label="更多"]').trigger('click')

    expect(canvas.nodeMenu?.nodeId).toBe(note!.id)
    expect(canvas.clickedNodeId).toBe(note!.id)
    expect(ui.panelOpen).toBe(false)
    wrapper.unmount()
  })

  it('色板和节点菜单互斥，不会叠在一起', async () => {
    const { useCanvasStore } = harness.use
    const wrapper = mountToolbar('note-1')
    const more = wrapper.get('[aria-label="更多"]')
    stubRect(more.element as HTMLElement)
    const canvas = useCanvasStore()

    await more.trigger('click')
    expect(canvas.nodeMenu?.nodeId).toBe('note-1')

    await wrapper.get('[aria-label="颜色"]').trigger('click', { button: 0 })
    await nextTick()
    expect(wrapper.find('.note-toolbar__palette').exists()).toBe(true)
    expect(canvas.nodeMenu).toBeNull()

    await more.trigger('click')
    await nextTick()
    expect(wrapper.find('.note-toolbar__palette').exists()).toBe(false)
    expect(canvas.nodeMenu?.nodeId).toBe('note-1')
    wrapper.unmount()
  })
})

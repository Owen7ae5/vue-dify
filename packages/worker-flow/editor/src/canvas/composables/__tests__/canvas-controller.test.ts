import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { CandidateState } from '@mg/worker-flow-editor/stores/canvas'
import type { CanvasContext } from '../canvas-context'
import { createCanvasController, type CanvasEventNode } from '../canvas-controller'
import type { BoxSelectApi } from '../useBoxSelect'

function makeController() {
  const nodes = [{ id: 'n1', data: { type: BlockEnum.Answer } }]
  const workflow = {
    nodes,
    edges: [],
    mutateNodeInPlace: vi.fn(),
  }
  const canvas = {
    candidate: null as CandidateState | null,
    hoveredEdgeId: null as string | null,
    closeMenus: vi.fn(),
    hoverEdge: vi.fn(),
    hoverNode: vi.fn(),
    clearPointerHover: vi.fn(),
  }
  const ui = {
    capabilities: { noteInteract: true, contextMenus: true },
    selectedNodeId: '',
    suppressPaneClick: false,
  }
  const actions = {
    addConnectedEdge: vi.fn(),
    selectNode: vi.fn(),
    selectEdge: vi.fn(),
    openSelectionMenu: vi.fn(),
    openEdgeMenu: vi.fn(),
    openNodeMenu: vi.fn(),
    openPaneMenu: vi.fn(),
    closeSelector: vi.fn(),
    cancelCandidate: vi.fn(),
    beginNodeDrag: vi.fn(),
    endNodeDrag: vi.fn(),
    syncLayer: vi.fn(),
  }
  const snap = { begin: vi.fn(), clear: vi.fn(), apply: vi.fn() }
  const vueFlow = {
    nodesSelectionActive: ref(false),
    screenToFlowCoordinate: (p: { x: number; y: number }) => ({ x: p.x, y: p.y }),
  }
  const ctx = {
    workflow,
    canvas,
    ui,
    actions,
    snap,
    vueFlow,
    isHand: ref(false),
    contextMenuOpen: ref(false),
    pointer: ref(null),
  } as unknown as CanvasContext

  const box: BoxSelectApi = {
    ignoreNextPaneClick: false,
    clickAwayFromCanvas: vi.fn(),
    onSelectionStart: vi.fn(),
    onSelectionEnd: vi.fn(),
  }

  return { controller: createCanvasController(ctx, box), ctx, box, actions }
}

describe('CanvasController pane context menu', () => {
  it('有 candidate 时取消候选，不打开菜单', () => {
    const { controller, ctx, actions } = makeController()
    ctx.canvas.candidate = { type: BlockEnum.Answer, x: 0, y: 0 }

    controller.handlePaneContextMenu({ clientX: 100, clientY: 200 })

    expect(actions.cancelCandidate).toHaveBeenCalled()
    expect(actions.openPaneMenu).not.toHaveBeenCalled()
  })

  it('无 candidate 时清选择并打开 pane 菜单', () => {
    const { controller, ctx, actions } = makeController()
    ctx.canvas.candidate = null
    ctx.vueFlow.nodesSelectionActive.value = true

    controller.handlePaneContextMenu({ clientX: 100, clientY: 200 })

    expect(ctx.vueFlow.nodesSelectionActive.value).toBe(false)
    expect(actions.selectNode).toHaveBeenCalledWith(null)
    expect(actions.closeSelector).toHaveBeenCalled()
    expect(actions.openPaneMenu).toHaveBeenCalledWith({
      x: 100,
      y: 200,
      flowX: 100,
      flowY: 200,
    })
  })

  it('contextMenus 关闭时不响应', () => {
    const { controller, ctx, actions } = makeController()
    ctx.ui.capabilities.contextMenus = false

    controller.handlePaneContextMenu({ clientX: 100, clientY: 200 })

    expect(actions.openPaneMenu).not.toHaveBeenCalled()
    expect(actions.selectNode).not.toHaveBeenCalled()
  })
})

describe('CanvasController node click', () => {
  it('普通节点打开面板', () => {
    const { controller, ctx, actions } = makeController()
    const node: CanvasEventNode = {
      id: 'n1',
      data: { type: BlockEnum.Answer, title: 'a', desc: '' },
    }

    controller.handleNodeClick(node)

    expect(ctx.canvas.closeMenus).toHaveBeenCalled()
    expect(ctx.vueFlow.nodesSelectionActive.value).toBe(false)
    expect(actions.selectNode).toHaveBeenCalledWith('n1', { openPanel: true })
  })

  it('Note 节点无 noteInteract 能力时不响应', () => {
    const { controller, ctx, actions } = makeController()
    ctx.ui.capabilities.noteInteract = false
    const node: CanvasEventNode = { id: 'n1', data: { type: BlockEnum.Note, title: 'n', desc: '' } }

    controller.handleNodeClick(node)

    expect(actions.selectNode).not.toHaveBeenCalled()
  })
})

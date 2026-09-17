/**
 * 画布交互态：悬停、菜单、选择器、多选、连线中。
 * 面板目标在 `useUiStore`，图持久态在 `useWorkflowStore`。
 */
import { reactive, ref, shallowRef } from 'vue'
import useContext from '@mg/worker-flow-editor/stores/use-context'
import {
  activeSelectorNodeId,
  isClickedNode as matchClickedNode,
  isEdgeActive as matchEdgeActive,
  isSelectorAnchor,
  shouldPinNodeAdd as matchPinNodeAdd,
  shouldPinNodeMore as matchPinNodeMore,
  shouldShowEdgeAdd as matchShowEdgeAdd,
} from '@mg/worker-flow-core/domain/chrome'
import type { ChromeEdge, ChromeState, SelectorAnchor } from '@mg/worker-flow-core/domain/chrome'
import type { BlockEnum, XYPosition } from '@mg/worker-flow-core/types/workflow'
import type {
  BlockSelectorState,
  CandidateState,
  EdgeMenuState,
  NodeMenuState,
  SelectorOpenPosition,
  SelectorPosition,
} from './index.type'

export function emptySelector(): BlockSelectorState {
  return {
    open: false,
    mode: 'after',
    sourceId: '',
    sourceHandle: 'source',
    edgeId: '',
    targetId: '',
    targetHandle: 'target',
    x: 24,
    y: 80,
    flowX: 0,
    flowY: 0,
    anchor: null,
  }
}

function selectorPlacement(position?: SelectorOpenPosition) {
  if (isSelectorAnchor(position)) {
    return { x: position.x, y: position.y, anchor: position }
  }
  return { x: position?.x ?? 24, y: position?.y ?? 80, anchor: null }
}

/** 原始 chrome 工厂（refs）；对外实例请用 `createCanvasStore`（reactive）。 */
export function createWorkflowChrome() {
  const hoveredNodeId = ref<string | null>(null)
  const draggingNodeId = ref<string | null>(null)
  const hoveredEdgeId = ref<string | null>(null)
  const nodeMenu = shallowRef<NodeMenuState | null>(null)
  const edgeMenu = shallowRef<EdgeMenuState | null>(null)
  const selectionMenu = shallowRef<{ x: number; y: number } | null>(null)
  const paneMenu = shallowRef<{ x: number; y: number; flowX: number; flowY: number } | null>(null)
  const boxSelecting = ref(false)
  const selector = shallowRef<BlockSelectorState>(emptySelector())
  const candidate = shallowRef<CandidateState | null>(null)
  const pointer = shallowRef<XYPosition | null>(null)
  const clickedNodeId = ref<string | null>(null)
  const showMiniMap = ref(true)
  const historyOpen = ref(false)
  const operatorMoreOpen = ref(false)
  const capturingCanvas = ref(false)
  const selectedNodeIds = ref<string[]>([])
  const selectedEdgeIds = ref<string[]>([])
  const connecting = shallowRef<{ active: boolean; sourceId?: string; sourceHandle?: string }>({
    active: false,
  })

  function chromeSnapshot() {
    return {
      clickedNodeId: clickedNodeId.value,
      hoveredNodeId: hoveredNodeId.value,
      draggingNodeId: draggingNodeId.value,
      hoveredEdgeId: hoveredEdgeId.value,
      insertEdgeId:
        selector.value.open && selector.value.mode === 'on-edge' && selector.value.edgeId
          ? selector.value.edgeId
          : null,
      selectorNodeId: activeSelectorNodeId(selector.value),
      menuNodeId: nodeMenu.value?.nodeId ?? null,
      menuEdgeId: edgeMenu.value?.edgeId ?? null,
      boxSelecting: boxSelecting.value,
    }
  }

  /** 只写 Click。不要在这里开面板或改 `selectedNodeId`——三种选中必须拆开。 */
  function clickNode(id: string | null) {
    clickedNodeId.value = id
  }

  function closeHistory() {
    historyOpen.value = false
  }

  function closeOperatorMore() {
    operatorMoreOpen.value = false
  }

  function closeMenus() {
    nodeMenu.value = null
    edgeMenu.value = null
    selectionMenu.value = null
    paneMenu.value = null
    closeHistory()
    closeOperatorMore()
  }

  function resetSelector() {
    selector.value = emptySelector()
  }

  function clearCandidate() {
    candidate.value = null
  }

  function startCandidate(type: BlockEnum, position?: SelectorPosition) {
    closeMenus()
    resetSelector()
    candidate.value = { type, x: position?.x ?? 0, y: position?.y ?? 0 }
  }

  function openNodeMenu(nodeId: string, position: Omit<NodeMenuState, 'nodeId'>) {
    closeMenus()
    resetSelector()
    clearCandidate()
    nodeMenu.value = { nodeId, ...position }
  }

  function toggleNodeMenu(nodeId: string, position: Omit<NodeMenuState, 'nodeId'>) {
    if (nodeMenu.value?.nodeId === nodeId) {
      closeMenus()
      return
    }
    openNodeMenu(nodeId, position)
  }

  function openEdgeMenu(edgeId: string, position: Omit<EdgeMenuState, 'edgeId'>) {
    closeMenus()
    resetSelector()
    clearCandidate()
    edgeMenu.value = { edgeId, ...position }
  }

  function openSelectionMenu(position: { x: number; y: number }) {
    closeMenus()
    resetSelector()
    clearCandidate()
    selectionMenu.value = position
  }

  function openPaneMenu(position: { x: number; y: number; flowX: number; flowY: number }) {
    closeMenus()
    clearCandidate()
    paneMenu.value = position
  }

  function setPointer(position: XYPosition) {
    pointer.value = position
  }

  function hoverNode(id: string | null) {
    hoveredNodeId.value = id
    if (id) hoveredEdgeId.value = null
  }

  function setDraggingNode(id: string | null) {
    draggingNodeId.value = id
  }

  function hoverEdge(id: string | null) {
    hoveredEdgeId.value = id
    if (id) hoveredNodeId.value = null
  }

  function clearPointerHover() {
    hoveredNodeId.value = null
    hoveredEdgeId.value = null
  }

  function setBoxSelecting(active: boolean) {
    boxSelecting.value = active
  }

  function nodeChrome(patch: Partial<ChromeState>): ChromeState {
    return {
      clickedNodeId: null,
      hoveredNodeId: null,
      draggingNodeId: null,
      hoveredEdgeId: null,
      insertEdgeId: null,
      selectorNodeId: null,
      menuNodeId: null,
      menuEdgeId: null,
      boxSelecting: false,
      ...patch,
    }
  }

  function isClickedNode(id: string) {
    return matchClickedNode(nodeChrome({ clickedNodeId: clickedNodeId.value }), id)
  }

  function shouldPinNodeMore(id: string) {
    return matchPinNodeMore(
      nodeChrome({
        clickedNodeId: clickedNodeId.value,
        menuNodeId: nodeMenu.value?.nodeId ?? null,
      }),
      id,
    )
  }

  function shouldPinNodeAdd(id: string) {
    return matchPinNodeAdd(
      nodeChrome({
        clickedNodeId: clickedNodeId.value,
        selectorNodeId: activeSelectorNodeId(selector.value),
      }),
      id,
    )
  }

  function isEdgeActive(edge: ChromeEdge) {
    return matchEdgeActive(chromeSnapshot(), edge)
  }

  function shouldShowEdgeAdd(edgeId: string, labelHover = false) {
    return matchShowEdgeAdd(chromeSnapshot(), edgeId, labelHover)
  }

  function openSelector(
    sourceId: string,
    sourceHandle = 'source',
    position?: SelectorOpenPosition,
  ) {
    clearCandidate()
    selector.value = {
      ...emptySelector(),
      open: true,
      mode: 'after',
      sourceId,
      sourceHandle,
      ...selectorPlacement(position),
    }
  }

  function openBeforeSelector(
    targetId: string,
    targetHandle = 'target',
    position?: SelectorOpenPosition,
  ) {
    clearCandidate()
    selector.value = {
      ...emptySelector(),
      open: true,
      mode: 'before',
      targetId,
      targetHandle,
      ...selectorPlacement(position),
    }
  }

  function openEdgeSelector(payload: {
    edgeId: string
    sourceId: string
    sourceHandle?: string
    targetId: string
    targetHandle?: string
    x?: number
    y?: number
    anchor?: SelectorAnchor | null
  }) {
    clearCandidate()
    const placed = payload.anchor
      ? { x: payload.anchor.x, y: payload.anchor.y, anchor: payload.anchor }
      : selectorPlacement(
          payload.x != null && payload.y != null ? { x: payload.x, y: payload.y } : undefined,
        )
    selector.value = {
      ...emptySelector(),
      open: true,
      mode: 'on-edge',
      sourceId: payload.sourceId,
      sourceHandle: payload.sourceHandle ?? 'source',
      edgeId: payload.edgeId,
      targetId: payload.targetId,
      targetHandle: payload.targetHandle ?? 'target',
      ...placed,
    }
  }

  function openPaneSelector(
    position: SelectorPosition & { flowX: number; flowY: number; anchor?: SelectorAnchor | null },
  ) {
    clearCandidate()
    selector.value = {
      ...emptySelector(),
      open: true,
      mode: 'on-pane',
      x: position.x,
      y: position.y,
      flowX: position.flowX,
      flowY: position.flowY,
      anchor: position.anchor ?? null,
    }
  }

  function openReplaceSelector(nodeId: string, position?: SelectorPosition) {
    clearCandidate()
    selector.value = {
      ...emptySelector(),
      open: true,
      mode: 'replace',
      sourceId: nodeId,
      x: position?.x ?? 24,
      y: position?.y ?? 80,
    }
  }

  function closeSelector() {
    selector.value = { ...selector.value, open: false }
  }

  function toggleHistory() {
    if (historyOpen.value) {
      closeHistory()
      return
    }
    nodeMenu.value = null
    edgeMenu.value = null
    selectionMenu.value = null
    paneMenu.value = null
    resetSelector()
    clearCandidate()
    closeOperatorMore()
    historyOpen.value = true
  }

  function toggleOperatorMore() {
    if (operatorMoreOpen.value) {
      closeOperatorMore()
      return
    }
    nodeMenu.value = null
    edgeMenu.value = null
    selectionMenu.value = null
    paneMenu.value = null
    resetSelector()
    clearCandidate()
    closeHistory()
    operatorMoreOpen.value = true
  }

  function toggleMiniMap() {
    showMiniMap.value = !showMiniMap.value
  }

  function selectNodes(ids: string[]) {
    selectedNodeIds.value = ids
    selectedEdgeIds.value = []
  }

  function selectEdges(ids: string[]) {
    selectedEdgeIds.value = ids
    selectedNodeIds.value = []
  }

  function startConnecting(sourceId: string, sourceHandle = 'source') {
    connecting.value = { active: true, sourceId, sourceHandle }
  }

  function stopConnecting() {
    connecting.value = { active: false }
  }

  function beginCapture() {
    capturingCanvas.value = true
  }

  function endCapture() {
    capturingCanvas.value = false
  }

  return {
    clickedNodeId,
    hoveredNodeId,
    draggingNodeId,
    hoveredEdgeId,
    nodeMenu,
    edgeMenu,
    selectionMenu,
    paneMenu,
    boxSelecting,
    selector,
    candidate,
    pointer,
    showMiniMap,
    historyOpen,
    operatorMoreOpen,
    capturingCanvas,
    selectedNodeIds,
    selectedEdgeIds,
    connecting,
    selectNodes,
    selectEdges,
    startConnecting,
    stopConnecting,
    beginCapture,
    endCapture,
    clickNode,
    closeMenus,
    closeHistory,
    closeOperatorMore,
    toggleHistory,
    toggleOperatorMore,
    resetSelector,
    startCandidate,
    clearCandidate,
    openNodeMenu,
    toggleNodeMenu,
    openEdgeMenu,
    openSelectionMenu,
    openPaneMenu,
    setPointer,
    hoverNode,
    setDraggingNode,
    hoverEdge,
    clearPointerHover,
    setBoxSelecting,
    isClickedNode,
    shouldPinNodeMore,
    shouldPinNodeAdd,
    isEdgeActive,
    shouldShowEdgeAdd,
    openSelector,
    openBeforeSelector,
    openEdgeSelector,
    openPaneSelector,
    openReplaceSelector,
    closeSelector,
    toggleMiniMap,
  }
}

export function createCanvasStore() {
  return reactive(createWorkflowChrome())
}

const [provideCanvasStore, injectCanvasStore] = useContext(
  { name: 'CanvasStore', key: Symbol.for('mg.wf.CanvasStore') },
  createCanvasStore,
)

export const useProvideCanvasStore = provideCanvasStore

export function useCanvasStore() {
  return injectCanvasStore('useCanvasStore')
}

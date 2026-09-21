import type { Component } from 'vue'
import { computed, effectScope, markRaw, reactive, ref, shallowRef, toRaw } from 'vue'
import { useTimeoutFn } from '@vueuse/core'
import type { ComponentMountingOptions, VueWrapper } from '@vue/test-utils'
import { mount as vueMount } from '@vue/test-utils'
import { CHAT_SYS_VARS, DEFAULT_VIEWPORT, SYS_VARS } from '@mg/worker-flow-core/constants/workflow'
import { presentGraph } from '@mg/worker-flow-core/domain/canvas'
import { fitParentContainer } from '@mg/worker-flow-core/domain/container'
import {
  activeSelectorNodeId,
  editorCapabilities,
  isClickedNode as matchClickedNode,
  isSelectorAnchor,
  shouldPinNodeAdd as matchPinNodeAdd,
  shouldPinNodeMore as matchPinNodeMore,
} from '@mg/worker-flow-core/domain/chrome'
import type { ChromeState, SelectorAnchor } from '@mg/worker-flow-core/domain/chrome'
import {
  canAddNextFrom,
  canAddPrevTo,
  cloneGraph,
  indexChildrenByParent,
  indexIncomingTargets,
  insertNode,
  isNoopDataPatch,
  markSelected,
  patchNodeData,
  withNodeSize,
} from '@mg/worker-flow-core/domain/graph'
import { opensConfigPanel, isContainerType } from '@mg/worker-flow-core/domain/node-rules'
import { createVariableResolver, filterVarsByType } from '@mg/worker-flow-core/domain/variable'
import {
  EDITOR_CHROME_UI_KEY,
  GRAPH_ACTIONS_KEY,
  NODE_CHROME_KEY,
  NODE_VALIDATION_KEY,
  WORKFLOW_OPTION_HOST_KEY,
} from '@mg/worker-flow-core/domain/ports'
import type {
  EditorChromeUi,
  GraphActions,
  NodeChildBox,
  NodeChromeFactory,
  NodeValidationApi,
  WorkflowOptionHost,
} from '@mg/worker-flow-core/domain/ports'
import { nodeIssueBadge, validateGraph } from '@mg/worker-flow-core/domain/validation'
import { anyReplaced } from '@mg/worker-flow-core/utils/array'
import { createNodeId } from '@mg/worker-flow-core/utils/id'
import { EXAMPLE_DSL, parseDslDocument } from '@mg/worker-flow-dsl'
import { LAYER_CONFIG_KEY } from '@mg/worker-flow-nodes/ui/surface/index'
import type {
  BlockEnum,
  CommonNodeType,
  PersistentGraph,
  PresentedGraph,
  Viewport,
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
  WorkflowVariable,
} from '@mg/worker-flow-core/types/workflow'
import { AppMode, ControlMode, EditorMode, VarType } from '@mg/worker-flow-core/types/workflow'
import type { AnyNodePatch } from '@mg/worker-flow-core/types/workflow'
import type { PopoverBox, PopoverPlacement } from '@mg/worker-flow-core/domain/chrome/popover'

export type NodeTestProvides = Record<symbol, unknown>

type InPlaceNodePatch = {
  width?: number
  height?: number
  style?: WorkflowNode['style']
  data?: WorkflowNode['data']
  expandParent?: boolean
}

type NodeMenuState = {
  nodeId: string
  x: number
  y: number
  anchor?: PopoverBox
  placement?: PopoverPlacement
  offset?: number
}

type EdgeMenuState = {
  edgeId: string
  x: number
  y: number
}

type SelectorMode = 'after' | 'before' | 'on-edge' | 'on-pane' | 'replace'

type SelectorPosition = { x: number; y: number }

type BlockSelectorState = {
  open: boolean
  mode: SelectorMode
  sourceId: string
  sourceHandle: string
  edgeId: string
  targetId: string
  targetHandle: string
  x: number
  y: number
  flowX: number
  flowY: number
  anchor: SelectorAnchor | null
}

type CandidateState = {
  type: BlockEnum
  x: number
  y: number
}

type NodeWorkflowStore = ReturnType<typeof createNodeWorkflowStore>
type NodeCanvasStore = ReturnType<typeof createNodeCanvasStore>
type NodeUiStore = ReturnType<typeof createNodeUiStore>
type NodeMetaStore = ReturnType<typeof createNodeMetaStore>
type NodeHistoryStore = ReturnType<typeof createNodeHistoryStore>

export type NodeGraphActions = GraphActions & {
  addNodeAt: (type: BlockEnum, position?: { x: number; y: number }) => void
  addNoteAt: (position: { x: number; y: number }) => void
  addNodeAfter: (type: BlockEnum, sourceId?: string, sourceHandle?: string) => void
  addNodeBefore: (type: BlockEnum, targetId?: string, targetHandle?: string) => void
  importYaml: (yaml: string) => void
  openSelector: (
    sourceId: string,
    sourceHandle?: string,
    position?: SelectorAnchor | SelectorPosition,
  ) => void
  openBeforeSelector: (
    targetId: string,
    targetHandle?: string,
    position?: SelectorAnchor | SelectorPosition,
  ) => void
  toggleNodeMenu: (nodeId: string, position: Omit<NodeMenuState, 'nodeId'>) => void
  syncParentContainer: (id: string) => void
  updateNodeData: (
    id: string,
    patch: Record<string, unknown>,
    expect?: BlockEnum | readonly BlockEnum[],
  ) => void
  promoteNode: (id: string, type: BlockEnum, keep?: Record<string, unknown>) => void
}

type NodeHarness = {
  provides: NodeTestProvides
  use: {
    useWorkflowStore: () => NodeWorkflowStore
    useWorkflowMetaStore: () => NodeMetaStore
    useCanvasStore: () => NodeCanvasStore
    useUiStore: () => NodeUiStore
    useHistoryStore: () => NodeHistoryStore
    useGraphActions: () => NodeGraphActions
    mountWith: (
      component: unknown,
      options?: Record<string, unknown>,
    ) => VueWrapper<Record<string, unknown>>
    dispose: () => void
  }
}

function copyViewport(next: Viewport | undefined): Viewport {
  if (!next) return { ...DEFAULT_VIEWPORT }
  return { x: next.x, y: next.y, zoom: next.zoom }
}

function selectedIdOf(nodes: WorkflowNode[]): string | null | undefined {
  let found: string | null = null
  for (const node of nodes) {
    if (!node.selected) continue
    if (found !== null) return undefined
    found = node.id
  }
  return found
}

function markNodeConfigRaw(node: WorkflowNode): WorkflowNode {
  const data = node.data as Record<string, unknown>
  const config = data.config
  if (!config || typeof config !== 'object') return node
  return {
    ...node,
    data: {
      ...data,
      config: markRaw(config),
    } as unknown as WorkflowNode['data'],
  }
}

function createNodeWorkflowStore() {
  const nodes = shallowRef<WorkflowNode[]>([])
  const edges = shallowRef<WorkflowEdge[]>([])
  const incomingTargets = shallowRef(new Set<string>())
  const childrenByParent = shallowRef(new Map<string, WorkflowNode[]>())
  const viewport = ref<Viewport>({ ...DEFAULT_VIEWPORT })
  let projectedSelectedId: string | null | undefined
  const dirty = ref(false)

  const graph = computed<WorkflowGraph>(() => ({
    nodes: nodes.value,
    edges: edges.value,
    viewport: viewport.value,
  }))

  function markDirty() {
    dirty.value = true
  }

  function markSaved() {
    dirty.value = false
  }

  function canAddPrevNode(id: string, mode: AppMode) {
    if (incomingTargets.value.has(id)) return false
    return canAddPrevTo({ nodes: nodes.value, edges: edges.value }, id, mode)
  }

  function setGraph(next: PresentedGraph) {
    if (next.viewport) viewport.value = copyViewport(next.viewport)

    const nodesUnchanged = next.nodes === nodes.value
    const edgesUnchanged = next.edges === edges.value
    if (nodesUnchanged && edgesUnchanged) return
    markDirty()

    if (nodesUnchanged) {
      edges.value = next.edges
      incomingTargets.value = indexIncomingTargets(next.edges)
      return
    }

    const nextNodes = next.nodes.map((node) => {
      if (!node.expandParent) return node
      return { ...node, expandParent: false }
    })
    nodes.value = anyReplaced(next.nodes, nextNodes) ? nextNodes : next.nodes
    childrenByParent.value = indexChildrenByParent(nodes.value)
    projectedSelectedId = selectedIdOf(nodes.value)
    if (!edgesUnchanged) {
      edges.value = next.edges
      incomingTargets.value = indexIncomingTargets(next.edges)
    }
  }

  function clearSelectedEdges() {
    const nextEdges = edges.value.map((edge) => {
      if (!edge.selected) return edge
      return { ...edge, selected: false }
    })
    if (anyReplaced(edges.value, nextEdges)) edges.value = nextEdges
  }

  function applySelection(id: string | null) {
    if (projectedSelectedId === undefined) {
      projectedSelectedId = selectedIdOf(nodes.value)
    }
    if (projectedSelectedId === id) {
      clearSelectedEdges()
      return
    }

    const prevId = projectedSelectedId
    const nextNodes = nodes.value.map((node) => {
      if (prevId !== undefined && node.id !== prevId && node.id !== id) return node
      const selected = node.id === id
      if (Boolean(node.selected) === selected) return node
      return { ...node, selected }
    })
    if (anyReplaced(nodes.value, nextNodes)) nodes.value = nextNodes
    clearSelectedEdges()
    projectedSelectedId = id
  }

  function syncViewport(next: Viewport) {
    const cur = viewport.value
    if (cur.x === next.x && cur.y === next.y && cur.zoom === next.zoom) return
    viewport.value = { x: next.x, y: next.y, zoom: next.zoom }
  }

  function writeGraph(next: WorkflowGraph, selectId: string | null) {
    const nodesWithRawConfig = next.nodes.map(markNodeConfigRaw)
    setGraph(presentGraph(markSelected({ ...next, nodes: nodesWithRawConfig }, selectId), selectId))
    viewport.value = copyViewport(next.viewport)
  }

  function hydrateGraph(next: WorkflowGraph, selectId: string | null) {
    writeGraph(next, selectId)
    dirty.value = false
  }

  function applyGraph(next: WorkflowGraph, selectId: string | null) {
    writeGraph(next, selectId)
  }

  function snapshot(): PersistentGraph {
    return markRaw(
      cloneGraph({
        nodes: nodes.value.map((node) => toRaw(node)),
        edges: edges.value.map((edge) => toRaw(edge)),
      } as WorkflowGraph),
    ) as PersistentGraph
  }

  function restore(next: PersistentGraph, selectId: string | null) {
    setGraph(presentGraph(cloneGraph(next), selectId))
  }

  function mutateNodeInPlace(id: string, patch: InPlaceNodePatch) {
    const node = nodes.value.find((item) => item.id === id)
    if (!node) return
    if ('width' in patch && patch.width !== undefined) node.width = patch.width
    if ('height' in patch && patch.height !== undefined) node.height = patch.height
    if ('style' in patch) node.style = patch.style
    if ('data' in patch && patch.data !== undefined) node.data = patch.data as CommonNodeType
    if ('expandParent' in patch) node.expandParent = patch.expandParent
  }

  return reactive({
    nodes,
    edges,
    incomingTargets,
    childrenByParent,
    viewport,
    graph,
    dirty,
    setGraph,
    applySelection,
    syncViewport,
    hydrateGraph,
    applyGraph,
    snapshot,
    restore,
    mutateNodeInPlace,
    markDirty,
    markSaved,
    canAddPrevNode,
  })
}

function emptySelector(): BlockSelectorState {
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

function selectorPlacement(position?: SelectorAnchor | SelectorPosition) {
  if (isSelectorAnchor(position)) {
    return { x: position.x, y: position.y, anchor: position }
  }
  return { x: position?.x ?? 24, y: position?.y ?? 80, anchor: null }
}

function createNodeCanvasStore() {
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
  const pointer = shallowRef<{ x: number; y: number } | null>(null)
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

  function hoverNode(id: string | null) {
    hoveredNodeId.value = id
    if (id) hoveredEdgeId.value = null
  }

  function hoverEdge(id: string | null) {
    hoveredEdgeId.value = id
    if (id) hoveredNodeId.value = null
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

  function openSelector(
    sourceId: string,
    sourceHandle = 'source',
    position?: SelectorAnchor | SelectorPosition,
  ) {
    clearCandidate()
    const placed = selectorPlacement(position)
    selector.value = {
      ...emptySelector(),
      open: true,
      mode: 'after',
      sourceId,
      sourceHandle,
      ...placed,
    }
  }

  function openBeforeSelector(
    targetId: string,
    targetHandle = 'target',
    position?: SelectorAnchor | SelectorPosition,
  ) {
    clearCandidate()
    const placed = selectorPlacement(position)
    selector.value = {
      ...emptySelector(),
      open: true,
      mode: 'before',
      targetId,
      targetHandle,
      ...placed,
    }
  }

  function closeSelector() {
    selector.value = { ...selector.value, open: false }
  }

  return reactive({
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
    clickedNodeId,
    showMiniMap,
    historyOpen,
    operatorMoreOpen,
    capturingCanvas,
    selectedNodeIds,
    selectedEdgeIds,
    connecting,
    clickNode,
    closeMenus,
    resetSelector,
    startCandidate,
    clearCandidate,
    openNodeMenu,
    openEdgeMenu,
    openSelectionMenu,
    openPaneMenu,
    hoverNode,
    hoverEdge,
    setBoxSelecting,
    isClickedNode,
    shouldPinNodeMore,
    shouldPinNodeAdd,
    openSelector,
    openBeforeSelector,
    closeSelector,
  })
}

function createNodeUiStore(workflow: NodeWorkflowStore) {
  const selectedNodeId = ref<string | null>(null)
  const panelOpen = ref(false)
  const editorMode = ref<EditorMode>(EditorMode.Edit)
  const capabilities = computed(() => editorCapabilities(editorMode.value))
  const controlMode = ref<ControlMode>(ControlMode.Pointer)
  const spaceHand = ref(false)
  const variablesOpen = ref(false)
  const notice = ref<string | null>(null)
  const suppressPaneClick = ref(false)
  const focusNodeId = ref<string | null>(null)
  const focusSeq = ref(0)
  const noticeDelay = useTimeoutFn(
    () => {
      notice.value = null
    },
    2200,
    { immediate: false },
  )
  const paneClickGuard = useTimeoutFn(
    () => {
      suppressPaneClick.value = false
    },
    200,
    { immediate: false },
  )

  const selectedNode = computed(
    () => workflow.nodes.find((node) => node.id === selectedNodeId.value) ?? null,
  )

  function selectNode(id: string | null, options?: { openPanel?: boolean }) {
    selectedNodeId.value = id
    panelOpen.value = Boolean(id) && (options?.openPanel ?? true)
  }

  function clearNodeChrome() {
    selectedNodeId.value = null
    panelOpen.value = false
  }

  function restoreSelection(id: string | null) {
    selectedNodeId.value = id
    if (!id) panelOpen.value = false
  }

  function hydrateSelection(selectId: string | null, openPanel: boolean) {
    selectedNodeId.value = selectId
    panelOpen.value = Boolean(selectId) && openPanel
  }

  function armPaneClickGuard() {
    suppressPaneClick.value = true
    paneClickGuard.start()
  }

  function flashNotice(message: string) {
    notice.value = message
    noticeDelay.start()
  }

  function requestFocus(id: string | null) {
    focusNodeId.value = id
    focusSeq.value += 1
    if (id) armPaneClickGuard()
  }

  return reactive({
    selectedNodeId,
    panelOpen,
    editorMode,
    capabilities,
    controlMode,
    spaceHand,
    variablesOpen,
    notice,
    suppressPaneClick,
    focusNodeId,
    focusSeq,
    selectedNode,
    selectNode,
    clearNodeChrome,
    restoreSelection,
    hydrateSelection,
    armPaneClickGuard,
    flashNotice,
    requestFocus,
  })
}

function createNodeMetaStore(markDirty?: () => void) {
  const appName = ref('示例工作流')
  const appMode = ref<AppMode>('workflow')
  const environmentVariables = ref<WorkflowVariable[]>([])
  const conversationVariables = ref<WorkflowVariable[]>([])

  function setAppMode(mode: AppMode) {
    appMode.value = mode
    markDirty?.()
  }

  function hydrateMeta(options?: { mode?: AppMode; name?: string }) {
    if (options?.mode !== undefined) appMode.value = options.mode
    if (options?.name !== undefined) appName.value = options.name
  }

  return reactive({
    appName,
    appMode,
    environmentVariables,
    conversationVariables,
    setAppMode,
    hydrateMeta,
  })
}

function createNodeHistoryStore() {
  const previewing = ref(false)

  function isPreviewing() {
    return previewing.value
  }

  function beginPreview() {
    if (previewing.value) return false
    previewing.value = true
    return true
  }

  function commitPreview() {
    previewing.value = false
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  function saveStateToHistory() {}
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  function undo() {}
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  function redo() {}
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  function resetHistory() {}

  return reactive({
    isPreviewing,
    beginPreview,
    commitPreview,
    saveStateToHistory,
    undo,
    redo,
    resetHistory,
  })
}

function createNodeGraphActions(stores: {
  workflow: NodeWorkflowStore
  canvas: NodeCanvasStore
  ui: NodeUiStore
  meta: NodeMetaStore
  history: NodeHistoryStore
}): NodeGraphActions {
  const { workflow, canvas, ui, meta, history } = stores

  function liveGraph(): WorkflowGraph {
    return {
      nodes: workflow.nodes,
      edges: workflow.edges,
      viewport: { ...workflow.viewport },
    }
  }

  function showGraph(graph: WorkflowGraph, liftId: string | null) {
    workflow.setGraph(presentGraph(graph, liftId))
  }

  function apply(
    next: WorkflowGraph,
    selectId?: string | null,
    record = true,
    options: { openPanel?: boolean; focus?: boolean } = {},
  ) {
    if (history.isPreviewing()) history.commitPreview()

    if (record && (liveGraph().nodes !== next.nodes || liveGraph().edges !== next.edges)) {
      history.saveStateToHistory()
    }

    const liftId = selectId === undefined ? ui.selectedNodeId : selectId
    if (selectId === undefined) {
      showGraph(next, liftId)
      return
    }

    ui.hydrateSelection(selectId, options.openPanel ?? true)
    workflow.applyGraph(next, selectId)
    canvas.clickNode(selectId)
    canvas.resetSelector()
    canvas.closeMenus()
    if (selectId) ui.armPaneClickGuard()
  }

  function selectNode(id: string | null, options?: { openPanel?: boolean }) {
    if (id) ui.armPaneClickGuard()
    const current = liveGraph()
    const marked = markSelected(current, id)
    if (id !== null && id === canvas.clickedNodeId && marked === current) {
      ui.selectNode(id, options)
      canvas.clickNode(id)
      return
    }
    showGraph(marked, id)
    ui.selectNode(id, options)
    canvas.clickNode(id)
  }

  function containerChildIds(type: BlockEnum) {
    if (!isContainerType(type)) return {}
    return {
      startId: createNodeId(),
      endId: type === 'loop' ? createNodeId() : undefined,
    }
  }

  function addNodeAt(type: BlockEnum, position?: { x: number; y: number }) {
    if (!ui.capabilities.createNodes) return
    const at = position ?? { x: 0, y: 0 }
    const result = insertNode(liveGraph(), {
      at: 'on-pane',
      type,
      position: at,
      nodeId: createNodeId(),
      mode: meta.appMode,
      ...containerChildIds(type),
    })
    canvas.clearCandidate()
    canvas.closeSelector()
    if (!result.nodeId) return
    const selectNote = type === 'note'
    apply(result.graph, selectNote ? result.nodeId : null, true, {
      openPanel: false,
      focus: false,
    })
  }

  function addNoteAt(position: { x: number; y: number }) {
    addNodeAt('note', position)
  }

  function addNodeAfter(type: BlockEnum, sourceId?: string, sourceHandle = 'source') {
    const result = insertNode(liveGraph(), {
      at: 'after',
      type,
      sourceId: sourceId ?? '',
      sourceHandle,
      nodeId: createNodeId(),
      mode: meta.appMode,
      ...containerChildIds(type),
    })
    if (!result.nodeId) return
    apply(result.graph, result.nodeId, true)
  }

  function addNodeBefore(type: BlockEnum, targetId?: string, targetHandle = 'target') {
    const result = insertNode(liveGraph(), {
      at: 'before',
      type,
      targetId: targetId ?? '',
      targetHandle,
      nodeId: createNodeId(),
      mode: meta.appMode,
      ...containerChildIds(type),
    })
    if (!result.nodeId) return
    apply(result.graph, result.nodeId, true)
  }

  function importYaml(yaml: string) {
    const doc = parseDslDocument(yaml)
    meta.hydrateMeta({ mode: doc.mode })
    workflow.hydrateGraph(doc.graph, null)
    canvas.closeMenus()
    canvas.resetSelector()
    ui.clearNodeChrome()
  }

  function openSelector(
    sourceId: string,
    sourceHandle = 'source',
    position?: SelectorAnchor | SelectorPosition,
  ) {
    canvas.openSelector(sourceId, sourceHandle, position)
  }

  function openBeforeSelector(
    targetId: string,
    targetHandle = 'target',
    position?: SelectorAnchor | SelectorPosition,
  ) {
    canvas.openBeforeSelector(targetId, targetHandle, position)
  }

  function toggleNodeMenu(nodeId: string, position: Omit<NodeMenuState, 'nodeId'>) {
    if (!ui.capabilities.contextMenus) return
    if (canvas.nodeMenu?.nodeId === nodeId) {
      canvas.closeMenus()
      return
    }
    selectNode(nodeId, { openPanel: false })
    canvas.openNodeMenu(nodeId, position)
  }

  function beginPreview() {
    return history.beginPreview()
  }

  function commitPreview() {
    history.commitPreview()
  }

  function previewNodeSize(id: string, width: number, height: number) {
    const node = workflow.nodes.find((item) => item.id === id)
    if (!node) return
    const next = withNodeSize(node, width, height)
    if (next === node) return
    workflow.mutateNodeInPlace(id, {
      width: next.width,
      height: next.height,
      style: next.style,
    })
  }

  function previewNodeData(id: string, patch: Record<string, unknown>) {
    const node = workflow.nodes.find((item) => item.id === id)
    if (!node || isNoopDataPatch(node.data, patch as AnyNodePatch)) return
    workflow.mutateNodeInPlace(id, {
      data: { ...node.data, ...patch } as CommonNodeType,
    })
  }

  function syncParentContainer(id: string) {
    const current = liveGraph()
    const next = fitParentContainer(current, id)
    if (next === current) return
    const parentId = current.nodes.find((item) => item.id === id)?.parentNode
    if (!parentId) return
    const grown = next.nodes.find((item) => item.id === parentId)
    if (!grown) return
    workflow.mutateNodeInPlace(parentId, {
      width: grown.width,
      height: grown.height,
      style: grown.style,
    })
  }

  function updateNodeData(
    id: string,
    patch: Record<string, unknown>,
    expect?: BlockEnum | readonly BlockEnum[],
  ) {
    const node = workflow.nodes.find((item) => item.id === id)
    if (!node) return
    if (expect) {
      const expected = Array.isArray(expect) ? expect : [expect]
      if (!expected.includes(node.data.type as BlockEnum)) return
    }
    const next = fitParentContainer(patchNodeData(liveGraph(), id, patch as AnyNodePatch), id)
    if (next === liveGraph()) return
    apply(next, undefined, false)
  }

  function promoteNode(id: string, type: BlockEnum, keep: Record<string, unknown> = {}) {
    // 壳测试不需要 promote
    updateNodeData(id, { type, ...keep })
  }

  const resolver = createVariableResolver()

  function getUpstreamVars(nodeId: string, expected?: VarType) {
    const fromGraph = resolver.resolve(liveGraph(), nodeId)
    const extras = [
      {
        nodeId: 'sys',
        title: '系统变量',
        vars: [...SYS_VARS, ...(meta.appMode === AppMode.AdvancedChat ? CHAT_SYS_VARS : [])].map(
          (item) => ({ variable: item.variable, type: item.type }),
        ),
      },
      {
        nodeId: 'env',
        title: '环境变量',
        vars: meta.environmentVariables.map((item) => ({
          variable: item.name,
          type: item.value_type === 'llm' ? VarType.string : item.value_type,
        })),
      },
    ]
    if (meta.appMode === AppMode.AdvancedChat) {
      extras.push({
        nodeId: 'conversation',
        title: '会话变量',
        vars: meta.conversationVariables.map((item) => ({
          variable: item.name,
          type: item.value_type === 'llm' ? VarType.string : item.value_type,
        })),
      })
    }
    const groups = [...fromGraph, ...extras.filter((item) => item.vars.length)]
    return expected ? filterVarsByType(groups, expected) : groups
  }

  return {
    beginPreview,
    commitPreview,
    previewNodeData,
    previewNodeSize,
    syncParentContainer,
    updateNodeData,
    promoteNode,
    selectNode,
    openSelector,
    openBeforeSelector,
    toggleNodeMenu,
    addNodeAt,
    addNoteAt,
    addNodeAfter,
    addNodeBefore,
    importYaml,
    getUpstreamVars,
  }
}

function createNodeChromeFactory(stores: {
  workflow: NodeWorkflowStore
  canvas: NodeCanvasStore
  ui: NodeUiStore
  meta: NodeMetaStore
  actions: NodeGraphActions
}): NodeChromeFactory {
  const { workflow, canvas, ui, meta, actions } = stores

  return (nodeId) => {
    const clicked = computed(() => canvas.isClickedNode(nodeId()))
    const adding = computed(() => canvas.shouldPinNodeAdd(nodeId()))
    const canAddNext = computed(
      () => ui.capabilities.createNodes && canAddNextFrom(workflow.graph, nodeId(), meta.appMode),
    )
    const canAddPrev = computed(
      () =>
        ui.capabilities.createNodes &&
        canAddPrevTo(workflow.graph, nodeId(), meta.appMode) &&
        !workflow.incomingTargets.has(nodeId()),
    )
    const showMore = computed(() => ui.capabilities.createNodes)
    const morePinned = computed(() => canvas.shouldPinNodeMore(nodeId()))
    const capabilities = computed(() => ({
      containerResize: ui.capabilities.containerResize,
      noteInteract: ui.capabilities.noteInteract,
    }))
    const selectedNodeId = computed(() => ui.selectedNodeId)

    function onSelect(options?: { openPanel?: boolean }) {
      const id = nodeId()
      const type = workflow.nodes.find((node) => node.id === id)?.data.type
      actions.selectNode(id, {
        openPanel: options?.openPanel ?? (type ? opensConfigPanel(type) : false),
      })
    }

    function onAdd(_event: MouseEvent, anchor: SelectorAnchor, handleId = 'source') {
      actions.openSelector(nodeId(), handleId, anchor)
    }

    function onAddPrev(_event: MouseEvent, anchor: SelectorAnchor) {
      actions.openBeforeSelector(nodeId(), 'target', anchor)
    }

    function getNodeSize(id: string) {
      const node = workflow.nodes.find((item) => item.id === id)
      if (!node) return undefined
      return { width: node.width, height: node.height }
    }

    function listChildBoxes(parentId: string): NodeChildBox[] {
      const boxes: NodeChildBox[] = []
      for (const node of workflow.childrenByParent.get(parentId) ?? []) {
        const live = node as WorkflowNode & { dimensions?: { width?: number; height?: number } }
        const measured = (value: unknown) =>
          typeof value === 'number' && value > 0 ? value : undefined
        boxes.push({
          position: node.position,
          width: measured(live.dimensions?.width) ?? measured(node.width),
          height: measured(live.dimensions?.height) ?? measured(node.height),
          data: node.data,
        })
      }
      return boxes
    }

    return {
      clicked,
      adding,
      canAddNext,
      canAddPrev,
      showMore,
      morePinned,
      capabilities,
      selectedNodeId,
      onSelect,
      onAdd,
      onAddPrev,
      getNodeSize,
      listChildBoxes,
      closeMenus: () => canvas.closeMenus(),
      actions,
    }
  }
}

function createNodeValidationApi(stores: { workflow: NodeWorkflowStore }): NodeValidationApi {
  return {
    badgeOf: (id: string) => {
      const result = validateGraph({
        nodes: stores.workflow.nodes,
        edges: stores.workflow.edges,
        viewport: { ...stores.workflow.viewport },
      })
      return nodeIssueBadge(result.issues, stores.workflow.nodes, id)
    },
  }
}

export function withNodeHarness(): NodeHarness {
  const scope = effectScope(true)
  const harness = scope.run(() => createNodeHarness(() => scope.stop()))
  if (!harness) throw new Error('effectScope already stopped')
  return harness
}

function createNodeHarness(dispose: () => void): NodeHarness {
  const workflow = createNodeWorkflowStore()
  const canvas = createNodeCanvasStore()
  const meta = createNodeMetaStore(workflow.markDirty)
  const ui = createNodeUiStore(workflow)
  const history = createNodeHistoryStore()

  const stores = { workflow, canvas, ui, meta, history }
  const actions = createNodeGraphActions(stores)
  const nodeChromeFactory = createNodeChromeFactory({ ...stores, actions })
  const nodeValidation = createNodeValidationApi(stores)
  const editorChromeUi: EditorChromeUi = {
    flashNotice: (message: string) => ui.flashNotice(message),
    isDark: computed(() => false),
    closeMenus: () => canvas.closeMenus(),
  }
  const workflowHost: WorkflowOptionHost = {}

  const provides: NodeTestProvides = {
    [GRAPH_ACTIONS_KEY]: actions,
    [NODE_CHROME_KEY]: nodeChromeFactory,
    [NODE_VALIDATION_KEY]: nodeValidation,
    [EDITOR_CHROME_UI_KEY]: editorChromeUi,
    [WORKFLOW_OPTION_HOST_KEY]: workflowHost,
    [LAYER_CONFIG_KEY]: { teleported: false },
  }

  function mountWith(
    component: unknown,
    options: Record<string, unknown> = {},
  ): VueWrapper<Record<string, unknown>> {
    const { attachTo, ...rest } = options
    const mergedProvide = { ...provides }
    const existingGlobal = (rest.global as Record<string, unknown> | undefined) ?? {}
    const existingProvide = (existingGlobal.provide as Record<string, unknown> | undefined) ?? {}
    for (const k of Object.keys(existingProvide)) {
      ;(mergedProvide as Record<string, unknown>)[k] = (existingProvide as Record<string, unknown>)[
        k
      ]
    }
    delete (rest as Record<string, unknown>).global
    return vueMount(
      component as Component,
      {
        ...rest,
        global: { ...existingGlobal, provide: mergedProvide },
        attachTo: (attachTo as Element | string | undefined) ?? document.body,
      } as unknown as ComponentMountingOptions<Component, Record<string, unknown>>,
    ) as VueWrapper<Record<string, unknown>>
  }

  return {
    provides,
    use: {
      useWorkflowStore: () => workflow,
      useWorkflowMetaStore: () => meta,
      useCanvasStore: () => canvas,
      useUiStore: () => ui,
      useHistoryStore: () => history,
      useGraphActions: () => actions,
      mountWith,
      dispose,
    },
  }
}

export { EXAMPLE_DSL }

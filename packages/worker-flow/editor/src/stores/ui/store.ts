/**
 * 编辑器 UI 态：选中、面板、手型、剪贴板、Toast、焦点。
 * 画布交互在 `useCanvasStore`；编辑器 UI 态在 `useUiStore`。
 */
import { computed, getCurrentScope, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue'
import useContext from '@mg/worker-flow-editor/stores/use-context'
import {
  DEFAULT_EDITOR_VIEWPORT,
  NODE_PANEL_MIN_WIDTH,
  clampNodePanelWidth,
  dockPaneSizes,
  editorCapabilities,
  isNodeConfigOpen,
} from '@mg/worker-flow-core/domain/chrome'
import type { WorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'
import { ControlMode, EditorMode } from '@mg/worker-flow-core/types/workflow'
import type {
  EditorMode as EditorModeType,
  WorkflowGraph,
} from '@mg/worker-flow-core/types/workflow'

export type VariablesMode = 'env' | 'conversation' | 'system'

export function createEditorChrome(workflow: WorkflowStore) {
  const variablesOpen = ref(false)
  const variablesMode = ref<VariablesMode>('env')
  const shortcutsOpen = ref(false)
  const editorMode = ref<EditorModeType>(EditorMode.Edit)
  const capabilities = computed(() => editorCapabilities(editorMode.value))
  const controlMode = ref<ControlMode>(ControlMode.Pointer)
  const spaceHand = ref(false)
  const selectedNodeId = ref<string | null>(null)
  const panelOpen = ref(false)
  const nodePanelWidth = ref(NODE_PANEL_MIN_WIDTH)
  const liveNodePanelWidth = ref<number | null>(null)
  const editorViewportWidth = ref(DEFAULT_EDITOR_VIEWPORT)
  const clipboard = shallowRef<WorkflowGraph | null>(null)
  const notice = ref<string | null>(null)
  const suppressPaneClick = ref(false)
  const focusNodeId = ref<string | null>(null)
  const focusSeq = ref(0)
  const applyViewportSeq = ref(0)
  const fitViewSeq = ref(0)
  const zoomToSeq = ref(0)
  const zoomToTarget = ref(1)
  const relayoutingCanvas = ref(false)
  let noticeTimer = 0
  let suppressTimer: ReturnType<typeof globalThis.setTimeout> | undefined

  const selectedNode = computed(
    () => workflow.nodes.find((node) => node.id === selectedNodeId.value) ?? null,
  )
  const selectedData = computed(() => selectedNode.value?.data ?? null)
  const nodePanelOpen = computed(() => isNodeConfigOpen(panelOpen.value, selectedData.value?.type))
  const dockPanes = computed(() =>
    dockPaneSizes(
      editorViewportWidth.value,
      nodePanelOpen.value,
      variablesOpen.value,
      nodePanelWidth.value,
    ),
  )
  const dockOffset = computed(
    () =>
      dockPaneSizes(
        editorViewportWidth.value,
        nodePanelOpen.value,
        variablesOpen.value,
        liveNodePanelWidth.value ?? nodePanelWidth.value,
      ).dock,
  )

  watch(
    nodePanelOpen,
    (open) => {
      if (!open) liveNodePanelWidth.value = null
    },
    { flush: 'sync' },
  )

  function flashNotice(message: string) {
    notice.value = message
    if (typeof window === 'undefined') return
    window.clearTimeout(noticeTimer)
    noticeTimer = window.setTimeout(() => {
      notice.value = null
    }, 2200)
  }

  function setVariablesOpen(open: boolean) {
    variablesOpen.value = open
  }

  function setVariablesMode(mode: VariablesMode) {
    variablesMode.value = mode
  }

  /** 对齐 Dify header：只开不关；关靠面板 X。 */
  function openVariablesMode(mode: VariablesMode) {
    variablesMode.value = mode
    variablesOpen.value = true
  }

  function toggleVariablesOpen() {
    setVariablesOpen(!variablesOpen.value)
  }

  function setShortcutsOpen(open: boolean) {
    shortcutsOpen.value = open
  }

  function setEditorMode(mode: EditorModeType) {
    editorMode.value = mode
    if (!editorCapabilities(mode).pointerMode) {
      spaceHand.value = false
      controlMode.value = ControlMode.Hand
    }
  }

  function setControlMode(mode: ControlMode) {
    if (!capabilities.value.pointerMode && mode === ControlMode.Pointer) return
    spaceHand.value = false
    controlMode.value = mode
  }

  function startSpaceHand() {
    if (controlMode.value === ControlMode.Hand) return
    spaceHand.value = true
    controlMode.value = ControlMode.Hand
  }

  function stopSpaceHand() {
    if (!spaceHand.value) return
    spaceHand.value = false
    controlMode.value = capabilities.value.pointerMode ? ControlMode.Pointer : ControlMode.Hand
  }

  function armPaneClickGuard() {
    suppressPaneClick.value = true
    globalThis.clearTimeout(suppressTimer)
    suppressTimer = globalThis.setTimeout(() => {
      suppressPaneClick.value = false
    }, 200)
  }

  function requestFocus(id: string | null) {
    focusNodeId.value = id
    focusSeq.value += 1
    if (id) armPaneClickGuard()
  }

  function requestApplyViewport() {
    relayoutingCanvas.value = true
    applyViewportSeq.value += 1
  }

  function requestFitView() {
    relayoutingCanvas.value = true
    fitViewSeq.value += 1
  }

  function requestZoomTo(zoom: number) {
    zoomToTarget.value = zoom
    zoomToSeq.value += 1
  }

  function endCanvasRelayout() {
    relayoutingCanvas.value = false
  }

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

  function setClipboard(clip: WorkflowGraph | null) {
    clipboard.value = clip
  }

  function setNodePanelWidth(width: number, viewportWidth: number, chromeSlotOpen: boolean) {
    nodePanelWidth.value = clampNodePanelWidth(width, viewportWidth, chromeSlotOpen)
  }

  function setLiveNodePanelWidth(width: number | null) {
    if (width == null) {
      liveNodePanelWidth.value = null
      return
    }
    liveNodePanelWidth.value = clampNodePanelWidth(
      width,
      editorViewportWidth.value,
      variablesOpen.value,
    )
  }

  function setEditorViewportWidth(width: number) {
    if (width > 0) editorViewportWidth.value = width
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      window.clearTimeout(noticeTimer)
      globalThis.clearTimeout(suppressTimer)
    })
  }

  return {
    variablesOpen,
    variablesMode,
    shortcutsOpen,
    editorMode,
    capabilities,
    controlMode,
    spaceHand,
    selectedNodeId,
    panelOpen,
    nodePanelWidth,
    editorViewportWidth,
    nodePanelOpen,
    dockPanes,
    dockOffset,
    selectedNode,
    selectedData,
    clipboard,
    notice,
    suppressPaneClick,
    focusNodeId,
    focusSeq,
    applyViewportSeq,
    fitViewSeq,
    zoomToSeq,
    zoomToTarget,
    relayoutingCanvas,
    flashNotice,
    setVariablesOpen,
    setVariablesMode,
    openVariablesMode,
    toggleVariablesOpen,
    setShortcutsOpen,
    setEditorMode,
    setControlMode,
    startSpaceHand,
    stopSpaceHand,
    armPaneClickGuard,
    requestFocus,
    requestApplyViewport,
    requestFitView,
    requestZoomTo,
    endCanvasRelayout,
    selectNode,
    setNodePanelWidth,
    setLiveNodePanelWidth,
    setEditorViewportWidth,
    clearNodeChrome,
    restoreSelection,
    hydrateSelection,
    setClipboard,
  }
}

export function createUiStore(workflow: WorkflowStore) {
  return reactive(createEditorChrome(workflow))
}

const [provideUiStore, injectUiStore] = useContext(
  { name: 'UiStore', key: Symbol.for('mg.wf.UiStore') },
  createUiStore,
)

export const useProvideUiStore = provideUiStore

export function useUiStore() {
  return injectUiStore('useUiStore')
}

import { computed, markRaw, reactive, shallowRef } from 'vue'
import useContext from '@mg/worker-flow-editor/stores/use-context'
import {
  classifyHistoryEvent,
  commandFromGraphs,
  listHistoryEntries,
  mergeUpdateNodeData,
  WorkflowCommandType,
} from '@mg/worker-flow-core/domain/history'
import { clickAfterRestore } from '@mg/worker-flow-core/domain/chrome'
import { cloneGraph, contentsChanged } from '@mg/worker-flow-core/domain/graph'
import { persistLayers } from '@mg/worker-flow-core/domain/canvas'
import type { HistoryTag, WorkflowCommand } from '@mg/worker-flow-core/domain/history'
import type { PersistentGraph, WorkflowGraph } from '@mg/worker-flow-core/types/workflow'
import type { HistoryStoreDeps } from './index.type'

export const MAX_HISTORY = 100
const HISTORY_MERGE_MS = 800

type HistoryRecord = HistoryTag & {
  command: WorkflowCommand
  panelTargetId: string | null
}

/**
 * 历史栈只持语义 Command。手势 Preview 的快照仍在这里，不在 composable 闭包。
 * 条目带着 panelTargetId：undo 后面板指回当时那个人。
 * 写入、撤销、重做受 `recordable` 能力开关控制；EditorMode.Preview 下会关闭。
 */
export function createGraphHistory(hooks: {
  snapshot: () => PersistentGraph
  panelTarget: () => string | null
  restore: (graph: PersistentGraph, panelTargetId: string | null) => void
  /** 当前是否允许写入/撤销历史；EditorMode 等能力开关接入点 */
  recordable: () => boolean
}) {
  const past = shallowRef<HistoryRecord[]>([])
  const future = shallowRef<HistoryRecord[]>([])
  let mergingHistory = false
  let mergeTimer = 0
  let previewBefore: PersistentGraph | null = null

  const canUndo = computed(() => hooks.recordable() && past.value.length > 0)
  const canRedo = computed(() => hooks.recordable() && future.value.length > 0)
  const historyCount = computed(() => past.value.length)
  const historyEntries = computed(() =>
    listHistoryEntries(
      past.value.map(({ event, meta }) => ({ event, meta })),
      future.value.map(({ event, meta }) => ({ event, meta })),
    ),
  )

  function clearHistoryMerge() {
    mergingHistory = false
    if (mergeTimer) {
      globalThis.clearTimeout(mergeTimer)
      mergeTimer = 0
    }
  }

  function toRecord(command: WorkflowCommand, tag: HistoryTag): HistoryRecord {
    return {
      command: markRaw(command),
      panelTargetId: hooks.panelTarget(),
      event: tag.event,
      ...(tag.meta ? { meta: tag.meta } : {}),
    }
  }

  function abortPreview() {
    previewBefore = null
  }

  function isPreviewing() {
    return previewBefore != null
  }

  function beginPreview(graph: PersistentGraph) {
    if (previewBefore || !hooks.recordable()) return false
    previewBefore = markRaw(cloneGraph(graph))
    return true
  }

  function commitPreview(live: WorkflowGraph) {
    const snapshot = previewBefore
    previewBefore = null
    if (!snapshot || !hooks.recordable()) return
    if (!contentsChanged(snapshot, live)) return
    clearHistoryMerge()
    pushCommand(
      commandFromGraphs(snapshot, persistLayers(live)),
      classifyHistoryEvent(snapshot, live),
    )
  }

  function pushCommand(command: WorkflowCommand, tag: HistoryTag, merge = false) {
    if (!hooks.recordable()) return
    const last = past.value.at(-1)
    if (
      merge &&
      mergingHistory &&
      last?.command.type === WorkflowCommandType.UpdateNodeData &&
      command.type === WorkflowCommandType.UpdateNodeData
    ) {
      past.value = [
        ...past.value.slice(0, -1),
        toRecord(mergeUpdateNodeData(last.command, command), last),
      ]
      return
    }
    // merge 窗口内不可 merge 的 command 仍要落栈——吞掉会缺步且 future 残留。
    past.value = [...past.value.slice(-(MAX_HISTORY - 1)), toRecord(command, tag)]
    future.value = []
    if (merge) {
      mergingHistory = true
      mergeTimer = globalThis.setTimeout(() => {
        mergingHistory = false
        mergeTimer = 0
      }, HISTORY_MERGE_MS)
    } else {
      clearHistoryMerge()
    }
  }

  function resetHistory() {
    clearHistoryMerge()
    abortPreview()
    past.value = []
    future.value = []
  }

  function undo() {
    if (!hooks.recordable()) return
    const prev = past.value.at(-1)
    if (!prev) return
    abortPreview()
    clearHistoryMerge()
    const live = hooks.snapshot()
    past.value = past.value.slice(0, -1)
    future.value = [...future.value, prev]
    hooks.restore(prev.command.undo(live), prev.panelTargetId)
  }

  function redo() {
    if (!hooks.recordable()) return
    const next = future.value.at(-1)
    if (!next) return
    abortPreview()
    clearHistoryMerge()
    const live = hooks.snapshot()
    future.value = future.value.slice(0, -1)
    past.value = [...past.value, next]
    hooks.restore(next.command.apply(live), next.panelTargetId)
  }

  function jumpHistory(delta: number) {
    if (!hooks.recordable()) return
    const steps = Math.abs(delta)
    const run = delta < 0 ? undo : redo
    for (let i = 0; i < steps; i++) run()
  }

  return {
    canUndo,
    canRedo,
    historyCount,
    historyEntries,
    pushCommand,
    resetHistory,
    undo,
    redo,
    jumpHistory,
    isPreviewing,
    beginPreview,
    commitPreview,
  }
}

export function createHistoryStore(deps: HistoryStoreDeps) {
  const { workflow, canvas, ui } = deps
  return reactive(
    createGraphHistory({
      snapshot: workflow.snapshot,
      panelTarget: () => ui.selectedNodeId,
      recordable: () => ui.capabilities.historyRecord,
      restore: (next, panelTargetId) => {
        const clickId = clickAfterRestore({
          clickedNodeId: canvas.clickedNodeId,
          liveNodeIds: next.nodes.map((node) => node.id),
          fallbackId: panelTargetId,
        })
        ui.restoreSelection(panelTargetId)
        canvas.clickNode(clickId)
        workflow.restore(next, clickId)
      },
    }),
  )
}

const [provideHistoryStore, injectHistoryStore] = useContext(
  { name: 'HistoryStore', key: Symbol.for('mg.wf.HistoryStore') },
  createHistoryStore,
)

export const useProvideHistoryStore = provideHistoryStore

export function useHistoryStore() {
  return injectHistoryStore('useHistoryStore')
}

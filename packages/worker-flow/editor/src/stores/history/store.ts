import { computed, markRaw, reactive, shallowRef } from 'vue'
import useContext from '@mg/worker-flow-editor/stores/use-context'
import {
  classifyHistoryEvent,
  HistoryEvent,
  listHistoryEntries,
} from '@mg/worker-flow-core/domain/history'
import { clickAfterRestore } from '@mg/worker-flow-core/domain/chrome'
import {
  cloneGraph,
  contentsChanged,
  createGraphCloner,
  markSelected,
} from '@mg/worker-flow-core/domain/graph'
import { persistLayers } from '@mg/worker-flow-core/domain/canvas'
import type { HistoryEventMeta, HistoryTag } from '@mg/worker-flow-core/domain/history'
import type { PersistentGraph, WorkflowGraph } from '@mg/worker-flow-core/types/workflow'
import type { HistoryStoreDeps } from './index.type'

export const MAX_HISTORY = 200
const HISTORY_MERGE_MS = 500

/** 只对连击型 data 事件合并（对齐 Dify 500ms debounce 的真实目的：打字爆发）。
 * 结构事件是离散手势，两次快速加节点必须留两条，否则 undo 步数被偷。 */
const MERGEABLE_EVENTS = new Set<HistoryEvent>([
  HistoryEvent.NodeTitleChange,
  HistoryEvent.NodeDescriptionChange,
  HistoryEvent.NodeChange,
  HistoryEvent.NoteChange,
])

type HistoryRecord = {
  event?: HistoryEvent
  meta?: HistoryEventMeta
  graph: PersistentGraph
  panelTargetId: string | null
}

/**
 * 历史栈对齐 Dify 快照模型：`current` slot 是最近一次保存的整图快照
 * （对齐 `workflowHistory`），`past`/`future` 是前后状态链。条目不再存
 * 语义 Command，undo/redo 直接恢复快照。500ms 内同事件的连续保存合并为一条
 * （对齐 `saveStateToHistory` 的 debounce）。快照经 `markSelected` 剥掉
 * 选中态，对齐 `sanitizeWorkflowHistory`。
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
  const current = shallowRef<HistoryRecord | null>(null)
  const cloner = createGraphCloner()
  let previewing = false
  let previewBefore: PersistentGraph | null = null
  let lastSaveAt = 0

  const canUndo = computed(() => hooks.recordable() && past.value.length > 0)
  const canRedo = computed(() => hooks.recordable() && future.value.length > 0)
  const historyCount = computed(() => past.value.length)
  const historyEntries = computed(() =>
    listHistoryEntries(
      past.value.map(({ event, meta }) => ({ event, meta })),
      current.value ? { event: current.value.event, meta: current.value.meta } : undefined,
      future.value.map(({ event, meta }) => ({ event, meta })),
    ),
  )

  function sanitize(graph: PersistentGraph): PersistentGraph {
    return markSelected(graph, null)
  }

  /** 入栈必须克隆：persistLayers 产出的节点与 live 共享引用，就地补丁会改穿快照。
   * 对上一条记录做增量克隆——未变节点复用其冻结对象，一阵连打只克隆变化的节点。 */
  function toRecord(graph: PersistentGraph, tag: HistoryTag): HistoryRecord {
    return {
      graph: markRaw(cloner.cloneDelta(sanitize(graph), current.value?.graph ?? null)),
      panelTargetId: hooks.panelTarget(),
      event: tag.event,
      ...(tag.meta ? { meta: tag.meta } : {}),
    }
  }

  function seedCurrent() {
    current.value = {
      graph: markRaw(sanitize(hooks.snapshot())),
      panelTargetId: hooks.panelTarget(),
    }
  }

  function abortPreview() {
    previewing = false
    previewBefore = null
  }

  function isPreviewing() {
    return previewing
  }

  /** 手势起点仍拍快照：commit 时靠它判空编辑、分类事件。 */
  function beginPreview(graph: PersistentGraph) {
    if (previewing || !hooks.recordable()) return false
    previewing = true
    previewBefore = markRaw(cloneGraph(graph))
    return true
  }

  function commitPreview(live: WorkflowGraph) {
    const before = previewBefore
    abortPreview()
    if (!before || !hooks.recordable()) return
    if (!contentsChanged(before, live)) return
    saveStateToHistory(classifyHistoryEvent(before, live), persistLayers(live))
  }

  /**
   * 入栈一条新状态。`after` 是事件发生后的整图；撤销用的前态由 `current`
   * 链提供，调用方不用传 before。可合并事件 500ms 内的连续保存替换 `current`。
   * 调用方已保证是真编辑（apply 查引用、commitPreview 查 contentsChanged），
   * 这里不再做内容判重——contentsChanged 不比较边，纯边变更会被误吞。
   */
  function saveStateToHistory(tag: HistoryTag, after: PersistentGraph) {
    if (!hooks.recordable()) return
    const now = Date.now()
    const record = toRecord(after, tag)
    if (
      current.value?.event === tag.event &&
      MERGEABLE_EVENTS.has(tag.event) &&
      now - lastSaveAt < HISTORY_MERGE_MS
    ) {
      current.value = record
    } else {
      if (current.value) {
        past.value = [...past.value.slice(-(MAX_HISTORY - 1)), current.value]
      }
      current.value = record
      future.value = []
    }
    lastSaveAt = now
  }

  function resetHistory() {
    abortPreview()
    lastSaveAt = 0
    past.value = []
    future.value = []
    seedCurrent()
  }

  /** 撤销恢复被撤销条目的 panelTarget；redo 恢复条目自身的目标。 */
  function undo() {
    if (!hooks.recordable()) return
    const prev = past.value[past.value.length - 1]
    if (!prev) return
    abortPreview()
    lastSaveAt = 0
    past.value = past.value.slice(0, -1)
    if (current.value) future.value = [...future.value, current.value]
    const panelTargetId = current.value?.panelTargetId ?? null
    current.value = prev
    hooks.restore(prev.graph, panelTargetId)
  }

  function redo() {
    if (!hooks.recordable()) return
    const next = future.value[future.value.length - 1]
    if (!next) return
    abortPreview()
    lastSaveAt = 0
    future.value = future.value.slice(0, -1)
    if (current.value) past.value = [...past.value, current.value]
    current.value = next
    hooks.restore(next.graph, next.panelTargetId)
  }

  function jumpHistory(delta: number) {
    if (!hooks.recordable() || !delta) return
    const steps = Math.abs(delta)
    abortPreview()
    lastSaveAt = 0
    if (delta < 0) {
      if (steps > past.value.length) return
      const moving = past.value.slice(-steps)
      const target = moving[0]
      if (!target) return
      const toFuture = [
        ...(current.value ? [current.value] : []),
        ...moving.slice(1).slice().reverse(),
      ]
      past.value = past.value.slice(0, -steps)
      future.value = [...future.value, ...toFuture]
      current.value = target
      hooks.restore(target.graph, target.panelTargetId)
      return
    }
    if (steps > future.value.length) return
    const moving = future.value.slice(-steps)
    const target = moving[0]
    if (!target) return
    const toPast = [...(current.value ? [current.value] : []), ...moving.slice(1).slice().reverse()]
    past.value = [...past.value, ...toPast]
    future.value = future.value.slice(0, -steps)
    current.value = target
    hooks.restore(target.graph, target.panelTargetId)
  }

  seedCurrent()

  return {
    canUndo,
    canRedo,
    historyCount,
    historyEntries,
    saveStateToHistory,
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

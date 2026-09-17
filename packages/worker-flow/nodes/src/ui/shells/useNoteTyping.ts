import { onUnmounted } from 'vue'
import { useGraphActions } from '@mg/worker-flow-nodes/ui/surface/index'
import type { GraphActions } from '@mg/worker-flow-core/domain/ports'

const PERSIST_MS = 300

/**
 * 把 Note 编辑器的 change 防抖写进图。属于节点壳，不是 Lexical 插件。
 * `persistNow` 只 `beginPreview` + 就地补丁；打历史在 `commit` / unmount。
 * 不要在 `persistNow` 里 `commitPreview`，否则每 300ms 一条撤销。
 * Preview 有所有权：不是自己开的（如嵌在拖拽手势里）不结算，由 owner 收尾。
 */
export function useNoteTyping(nodeId: () => string, actions: GraphActions = useGraphActions()) {
  let persistTimer = 0
  let pending: { text: string; desc: string } | null = null
  let owned = false

  /** 编辑会话入口开 Preview：抓编辑前的图。已在别的 Preview 里就只借宿。 */
  function begin() {
    if (actions.beginPreview()) owned = true
  }

  /** 冲进 Preview，不打历史。嵌套手势只有打开 Preview 的那一层在结束时提交。 */
  function persistNow() {
    if (persistTimer) {
      window.clearTimeout(persistTimer)
      persistTimer = 0
    }
    if (!pending) return
    const next = pending
    pending = null
    if (actions.beginPreview()) owned = true
    actions.previewNodeData(nodeId(), next)
  }

  function commit() {
    persistNow()
    if (owned) actions.commitPreview()
    owned = false
  }

  function onChange(next: { text: string; desc: string }) {
    pending = next
    if (persistTimer) window.clearTimeout(persistTimer)
    persistTimer = window.setTimeout(persistNow, PERSIST_MS)
  }

  onUnmounted(commit)

  return { onChange, begin, commit }
}

import { onUnmounted } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { useGraphActions } from '@mg/worker-flow-nodes/ui/surface/index'
import type { GraphActions } from '@mg/worker-flow-core/domain/ports'

const PERSIST_MS = 300

/**
 * 把 Note 编辑器的 change 防抖写进图。属于节点壳，不是 Lexical 插件。
 * 正文不进工作流历史（对齐 Dify：Note 文本由 Lexical 自带 undo 管），
 * 所以只就地补丁，不走 Preview，flush 也不打历史。
 */
export function useNoteTyping(nodeId: () => string, actions: GraphActions = useGraphActions()) {
  let pending: { text: string; desc: string } | null = null

  function write() {
    if (!pending) return
    const next = pending
    pending = null
    actions.previewNodeData(nodeId(), next)
  }

  const persist = useDebounceFn(write, PERSIST_MS)

  function flush() {
    persist.cancel()
    write()
  }

  function onChange(next: { text: string; desc: string }) {
    pending = next
    void persist()
  }

  onUnmounted(flush)

  return { onChange, flush }
}

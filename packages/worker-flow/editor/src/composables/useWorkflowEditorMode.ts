import { type Ref } from 'vue'
import { toRefs } from 'vue'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { EditorMode } from '@mg/worker-flow-core/types/workflow'
import type { EditorMode as EditorModeType } from '@mg/worker-flow-core/types/workflow'

/**
 * 编辑器交互模式（edit / preview）。与文档 AppMode 无关。
 * 宿主可用 prop `mode` 灌入，也可用本 hook 读写。
 */
export function useWorkflowEditorMode() {
  const ui = useUiStore()
  const { editorMode } = toRefs(ui)

  return {
    mode: editorMode as Ref<EditorModeType>,
    setMode: (mode: EditorModeType) => ui.setEditorMode(mode),
  }
}

export { EditorMode }

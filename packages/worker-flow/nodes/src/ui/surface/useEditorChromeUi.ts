import { inject } from 'vue'
import type { InjectionKey } from 'vue'
import { EDITOR_CHROME_UI_KEY } from '@mg/worker-flow-core/domain/ports'
import type { EditorChromeUi } from '@mg/worker-flow-core/domain/ports'

const key = EDITOR_CHROME_UI_KEY as InjectionKey<EditorChromeUi>

export function useEditorChromeUi(): EditorChromeUi {
  const ui = inject(key, null)
  if (!ui) {
    throw new Error('EditorChromeUi 未注入：请在 WorkflowConfigProvider 下使用')
  }
  return ui
}

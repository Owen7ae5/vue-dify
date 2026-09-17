import { useEventListener } from '@vueuse/core'
import { useGraphActions } from '@mg/worker-flow-editor/composables/useGraphActions'
import { onHotkeyBlur, onHotkeyKeydown, onHotkeyKeyup, type HotkeyDeps } from './dispatch'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'

/** 唯一的 window adapter。逻辑在 dispatch，表在 chords。 */
export function useHotkeys(options: { onEscape?: () => void } = {}) {
  const ui = useUiStore()
  const actions = useGraphActions()
  const deps: HotkeyDeps = { ui, actions, onEscape: options.onEscape }

  useEventListener(window, 'keydown', (event: KeyboardEvent) => {
    onHotkeyKeydown(event, deps)
  })
  useEventListener(window, 'keyup', (event: KeyboardEvent) => {
    onHotkeyKeyup(event, deps)
  })
  useEventListener(window, 'blur', () => {
    onHotkeyBlur(deps)
  })
}

import { computed, type Ref } from 'vue'
import { toRefs } from 'vue'
import {
  shortcutHelpItems,
  chordLabel,
  CHORD_TITLES,
  CHORD_IDS,
} from '@mg/worker-flow-editor/composables/hotkeys/index'
import type {
  ShortcutHelpItem,
  ChordId,
  ChordPlatform,
} from '@mg/worker-flow-editor/composables/hotkeys/index'
import { useUiStore, type UiStore } from '@mg/worker-flow-editor/stores/ui/index'

/**
 * 快捷键：帮助清单 + 挂起调度（宿主模态打开时）。
 * 绑定仍在画布内 useHotkeys，宿主不要再绑 window。
 */
export function useWorkflowHotkeys(ui?: UiStore) {
  const store = ui ?? useUiStore()
  const { shortcutsOpen } = toRefs(store)

  const helpItems = computed(() => shortcutHelpItems())

  function setSuspended(open: boolean) {
    store.setShortcutsOpen(open)
  }

  function suspend() {
    setSuspended(true)
  }

  function resume() {
    setSuspended(false)
  }

  return {
    suspended: shortcutsOpen as Ref<boolean>,
    setSuspended,
    suspend,
    resume,
    helpItems,
    chordLabel,
  }
}

export { shortcutHelpItems, chordLabel, CHORD_TITLES, CHORD_IDS }
export type { ShortcutHelpItem, ChordId, ChordPlatform }

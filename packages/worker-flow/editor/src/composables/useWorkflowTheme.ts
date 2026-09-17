import { toRefs } from 'vue'
import {
  ThemeMode,
  useThemeStore,
  applyTheme,
  resolveInitialTheme,
} from '@mg/worker-flow-editor/stores/theme/index'

/**
 * 工作流树内主题：改 store → 画布根 / ConfigProvider 根 `.wf-theme.dark` / 派生色。
 * 声明式优先：`<WorkflowConfigProvider :theme>`；宿主壳也可挂 `.wf-theme` 跟 `isDark`。
 */
export function useWorkflowTheme() {
  const store = useThemeStore()
  const { theme, isDark, canvasBg, dotColor, minimapNodeColor, minimapMaskColor } = toRefs(store)
  return {
    theme,
    isDark,
    canvasBg,
    dotColor,
    minimapNodeColor,
    minimapMaskColor,
    setTheme: store.setTheme,
    toggle: store.toggle,
  }
}

export { ThemeMode, applyTheme, resolveInitialTheme }

import type { ThemeMode } from '@mg/worker-flow-editor/stores/theme/index'

/** 宿主树根：注入 editor stores + 可选受控主题。 */
export type WorkflowConfigProviderProps = {
  /**
   * 受控主题：同步到本树 theme store（根 `.wf-theme` + `.dark`）。
   * 不传则不覆盖 store 默认；初始偏好可传 `resolveInitialTheme()`。
   * 支持 `v-model:theme`，子组件通过 `useWorkflowTheme().setTheme` 切换时会 emit `update:theme`。
   */
  theme?: ThemeMode
  /**
   * `true`：无包装 DOM，只 provide + sync。
   * `false`（默认）：根节点挂 `wf-theme` / `.dark`，供顶栏壳与画布同色。
   */
  abstract?: boolean
}

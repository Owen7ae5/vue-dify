import { nodeRegistry } from '@mg/worker-flow-nodes'
import { createLazyView } from '../lazy-view'

/**
 * 属性面板懒加载：自定义 Panel 优先，否则回落 SchemaDrivenPanel（formSchema）。
 */
export const getNodePanel = createLazyView(
  (type) =>
    nodeRegistry.panelLoaderOf(type) ??
    (nodeRegistry.formSchemaOf(type) ? () => import('./SchemaDrivenPanel.vue') : undefined),
)

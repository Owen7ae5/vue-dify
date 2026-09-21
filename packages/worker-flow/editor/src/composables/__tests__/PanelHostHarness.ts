import { defineComponent, h, shallowRef, watch, type Component } from 'vue'
import { providePanelHost } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { createEditorPanelHost } from '@mg/worker-flow-editor/composables/createEditorPanelHost'
import { PANEL_NODE_ID_KEY } from '@mg/worker-flow-editor/composables/useNodeData'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { provide } from 'vue'

/** 测试用：为单独挂载的 Panel 提供 PanelHost（对齐 NodeInspector）。 */
export function PanelHostHarness(panel: Component) {
  return defineComponent({
    name: 'PanelHostHarness',
    setup(_, { slots }) {
      const ui = useUiStore()
      const heldId = shallowRef<string | null>(ui.selectedNodeId)
      watch(
        () => ui.selectedNodeId,
        (id) => {
          heldId.value = id
        },
        { immediate: true },
      )
      provide(PANEL_NODE_ID_KEY, heldId)
      providePanelHost(createEditorPanelHost(heldId))
      return () => (slots.default ? slots.default() : h(panel))
    },
  })
}

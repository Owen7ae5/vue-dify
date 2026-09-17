import { computed, onUnmounted } from 'vue'
import { useCanvasExport } from '@mg/worker-flow-editor/composables/useCanvasExport'
import {
  registerImageExport,
  unregisterImageExport,
} from '@mg/worker-flow-editor/stores/image-export/index'
import type { ExportImageOptions, WorkflowImageExportApi } from '../host/editor-surface'

/**
 * 在持有 VueFlow 的组件 setup 里调用一次，把截图能力挂到注册表。
 * 宿主通过 useWorkflowImageExport() 取用。
 */
export function useRegisterImageExport() {
  const { exporting, exportCanvasImage } = useCanvasExport()

  const api: WorkflowImageExportApi = {
    exportingImage: computed(() => exporting.value),
    exportImage(options: ExportImageOptions) {
      return exportCanvasImage(options.format, options.scope, {
        download: options.download,
      })
    },
  }

  registerImageExport(api)
  onUnmounted(() => unregisterImageExport(api))
}

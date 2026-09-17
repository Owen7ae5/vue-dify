import { nextTick, ref } from 'vue'
import { useVueFlow } from '@vue-flow/core'
import { snapdom } from '@zumer/snapdom'
import saveAs from 'file-saver'
import {
  EXPORT_FIT_MIN_ZOOM,
  exportExcludeSelectors,
  exportImageFilename,
} from '@mg/worker-flow-core/domain/canvas'
import type { ExportScope, ImageFormat } from '@mg/worker-flow-core/domain/canvas'
import { useCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { useThemeStore } from '@mg/worker-flow-editor/stores/theme/index'
import { useWorkflowMetaStore } from '@mg/worker-flow-editor/stores/workflow-meta/index'

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

function keepLoadedImages(el: Element) {
  if (!(el instanceof HTMLImageElement)) return true
  return el.complete && el.naturalHeight !== 0
}

/** 导出期间 `capturingCanvas`：关裁剪、藏 chrome。整图导出会 fit 再截，结束必须还镜头。 */
export function useCanvasExport() {
  const canvas = useCanvasStore()
  const ui = useUiStore()
  const meta = useWorkflowMetaStore()
  const theme = useThemeStore()
  const { vueFlowRef, getViewport, setViewport, fitView } = useVueFlow()
  const exporting = ref(false)

  async function exportCanvasImage(
    format: ImageFormat,
    scope: ExportScope,
    options: { download?: boolean } = {},
  ): Promise<Blob> {
    const download = options.download !== false
    if (exporting.value || canvas.capturingCanvas) {
      throw new Error('正在导出，请稍候')
    }
    const el = vueFlowRef.value
    if (!el) {
      ui.flashNotice('导出失败')
      throw new Error('导出失败')
    }

    canvas.closeOperatorMore()
    exporting.value = true
    const previous = getViewport()
    const restore = scope === 'workflow'

    try {
      if (restore) {
        canvas.beginCapture()
        await nextTick()
        await fitView({
          padding: 0.2,
          minZoom: EXPORT_FIT_MIN_ZOOM,
          duration: 0,
        })
        await nextTick()
        await wait(160)
      }

      const blob = await snapdom.toBlob(el, {
        type: format,
        backgroundColor: theme.canvasBg,
        dpr: scope === 'workflow' ? 3 : 2,
        quality: 1,
        exclude: exportExcludeSelectors(),
        excludeMode: 'hide',
        filter: keepLoadedImages,
        embedFonts: true,
        reconcile: true,
      })
      if (download) {
        saveAs(blob, exportImageFilename(meta.appName, format, scope))
      }
      return blob
    } catch (error) {
      if (!(error instanceof Error && error.message === '导出失败')) {
        ui.flashNotice('导出失败')
      }
      throw error instanceof Error ? error : new Error('导出失败')
    } finally {
      if (restore) {
        await setViewport(previous, { duration: 0 })
        canvas.endCapture()
      }
      exporting.value = false
    }
  }

  return { exporting, exportCanvasImage }
}

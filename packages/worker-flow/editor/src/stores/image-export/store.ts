import { computed, reactive, shallowRef, type ComputedRef } from 'vue'
import useContext from '@mg/worker-flow-editor/stores/use-context'
import type {
  ExportImageOptions,
  WorkflowImageExportApi,
} from '@mg/worker-flow-editor/host/editor-surface'

export function createImageExportStore() {
  const registered = shallowRef<WorkflowImageExportApi | null>(null)

  function registerImageExport(api: WorkflowImageExportApi) {
    registered.value = api
  }

  function unregisterImageExport(api: WorkflowImageExportApi) {
    if (registered.value === api) registered.value = null
  }

  const exportingImage = computed(() => registered.value?.exportingImage.value ?? false)

  async function exportImage(options: ExportImageOptions): Promise<Blob> {
    const api = registered.value
    if (!api) {
      throw new Error('WorkflowEditor 未挂载，无法导出图片')
    }
    return api.exportImage(options)
  }

  return reactive({
    registerImageExport,
    unregisterImageExport,
    exportImage,
    exportingImage: exportingImage as ComputedRef<boolean>,
  })
}

const [provideImageExportStore, injectImageExportStore] = useContext(
  { name: 'ImageExportStore', key: Symbol.for('mg.wf.ImageExportStore') },
  createImageExportStore,
)

export const useProvideImageExportStore = provideImageExportStore

export function useImageExportStore() {
  return injectImageExportStore('useImageExportStore')
}

/** 宿主侧门面：与旧 useWorkflowImageExport 同形。 */
export function useWorkflowImageExport(
  store?: ReturnType<typeof createImageExportStore>,
): WorkflowImageExportApi {
  const _store = store ?? useImageExportStore()
  return {
    exportImage: (options) => _store.exportImage(options),
    exportingImage: computed(() => _store.exportingImage) as ComputedRef<boolean>,
  }
}

export function registerImageExport(
  api: WorkflowImageExportApi,
  store?: ReturnType<typeof createImageExportStore>,
) {
  const _store = store ?? useImageExportStore()
  _store.registerImageExport(api)
}

export function unregisterImageExport(
  api: WorkflowImageExportApi,
  store?: ReturnType<typeof createImageExportStore>,
) {
  const _store = store ?? useImageExportStore()
  _store.unregisterImageExport(api)
}

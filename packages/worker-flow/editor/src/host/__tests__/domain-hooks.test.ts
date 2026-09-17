import { computed, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'

let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
let useImageExportStore: ReturnType<typeof withEditorStores>['use']['useImageExportStore']
let useWorkflowMetaStore: ReturnType<typeof withEditorStores>['use']['useWorkflowMetaStore']
import {
  registerImageExport,
  unregisterImageExport,
  useWorkflowImageExport,
} from '@mg/worker-flow-editor/stores/image-export/index'
import type { WorkflowImageExportApi } from '../editor-surface'
import { useWorkflowDsl } from '@mg/worker-flow-editor/composables/useWorkflowDsl'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'

describe('useWorkflowImageExport', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useGraphActions,
      useImageExportStore,
      useWorkflowMetaStore,
      dispose: disposeStores,
    } = withEditorStores().use)
  })
  afterEach(() => disposeStores?.())

  it('未注册时 exportImage 抛错', async () => {
    const { exportImage, exportingImage } = useWorkflowImageExport(useImageExportStore())
    expect(exportingImage.value).toBe(false)
    await expect(exportImage({ format: 'png', scope: 'view' })).rejects.toThrow(/未挂载/)
  })

  it('注册后委托到实例 api', async () => {
    const blob = new Blob(['x'])
    const exporting = ref(false)
    const api: WorkflowImageExportApi = {
      exportingImage: computed(() => exporting.value),
      exportImage() {
        exporting.value = true
        exporting.value = false
        return Promise.resolve(blob)
      },
    }
    const imageExport = useImageExportStore()
    registerImageExport(api, imageExport)
    const host = useWorkflowImageExport(imageExport)
    await expect(host.exportImage({ format: 'png', scope: 'workflow' })).resolves.toBe(blob)
    unregisterImageExport(api, imageExport)
    await expect(host.exportImage({ format: 'png', scope: 'view' })).rejects.toThrow(/未挂载/)
  })
})

describe('useWorkflowDsl', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({
      useGraphActions,
      useImageExportStore,
      useWorkflowMetaStore,
      dispose: disposeStores,
    } = withEditorStores().use)
  })
  afterEach(() => disposeStores?.())

  it('importDsl / exportDsl 往返', () => {
    useGraphActions().importYaml(EXAMPLE_DSL)
    const dsl = useWorkflowDsl(useGraphActions(), useWorkflowMetaStore())
    const yaml = dsl.exportDsl()
    expect(yaml).toContain('version:')
    dsl.importDsl(yaml)
    expect(dsl.exportDsl()).toContain('version:')
  })
})

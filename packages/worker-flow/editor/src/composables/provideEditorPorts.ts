import type { EditorEnvironment } from '@mg/worker-flow-editor/stores/create-editor-environment'
import { createEditorPorts, provideEditorPortsFromMap } from './createEditorPorts'

/**
 * 挂编辑态端口（nodes inject）。与 provideEditorStores 同 setup：传入返回值，勿再 inject。
 */
export function provideEditorPorts(stores: EditorEnvironment) {
  const ports = createEditorPorts(stores)
  provideEditorPortsFromMap(ports)
}

import { computed } from 'vue'
import { provide } from 'vue'
import type { InjectionKey } from 'vue'
import {
  EDITOR_CHROME_UI_KEY,
  GRAPH_ACTIONS_KEY,
  NODE_CHROME_KEY,
  NODE_VALIDATION_KEY,
} from '@mg/worker-flow-core/domain/ports'
import type { EditorChromeUi, NodeValidationApi } from '@mg/worker-flow-core/domain/ports'
import type { EditorEnvironment } from '@mg/worker-flow-editor/stores/create-editor-environment'
import { createGraphActions } from './useGraphActions'
import { createNodeChromeApi } from './useNodeChrome'

const graphActionsKey = GRAPH_ACTIONS_KEY as InjectionKey<ReturnType<typeof createGraphActions>>
const nodeChromeKey = NODE_CHROME_KEY as InjectionKey<typeof createNodeChromeApi>
const validationKey = NODE_VALIDATION_KEY as InjectionKey<NodeValidationApi>
const chromeUiKey = EDITOR_CHROME_UI_KEY as InjectionKey<EditorChromeUi>

export type EditorPorts = {
  [GRAPH_ACTIONS_KEY]: ReturnType<typeof createGraphActions>
  [NODE_CHROME_KEY]: typeof createNodeChromeApi
  [NODE_VALIDATION_KEY]: NodeValidationApi
  [EDITOR_CHROME_UI_KEY]: EditorChromeUi
}

export function createEditorPorts(stores: EditorEnvironment): EditorPorts {
  const graphActions = createGraphActions({
    workflow: stores.workflow,
    meta: stores.workflowMeta,
    canvas: stores.canvas,
    ui: stores.ui,
    history: stores.history,
    validation: stores.validation,
    rules: stores.rules,
    report: stores.report,
    redactSecrets: stores.redactSecrets,
  })

  const validation: NodeValidationApi = {
    badgeOf: (id) => stores.validation.badgeOf(id),
  }

  const chromeUi: EditorChromeUi = {
    flashNotice: (message) => stores.ui.flashNotice(message),
    isDark: computed(() => stores.theme.isDark),
    closeMenus: () => stores.canvas.closeMenus(),
  }

  return {
    [GRAPH_ACTIONS_KEY]: graphActions,
    [NODE_CHROME_KEY]: createNodeChromeApi,
    [NODE_VALIDATION_KEY]: validation,
    [EDITOR_CHROME_UI_KEY]: chromeUi,
  }
}

export function provideEditorPortsFromMap(ports: EditorPorts) {
  provide(graphActionsKey, ports[GRAPH_ACTIONS_KEY])
  provide(nodeChromeKey, ports[NODE_CHROME_KEY])
  provide(validationKey, ports[NODE_VALIDATION_KEY])
  provide(chromeUiKey, ports[EDITOR_CHROME_UI_KEY])
}

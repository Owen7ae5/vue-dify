import { defineAsyncComponent, type Component } from 'vue'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const cache = new Map<BlockEnum, Component>()

export function getNodePanel(type: BlockEnum): Component | undefined {
  const cached = cache.get(type)
  if (cached) return cached
  const load = nodeRegistry.panelLoaderOf(type)
  if (load) {
    const panel = defineAsyncComponent(load as () => Promise<{ default: Component }>)
    cache.set(type, panel)
    return panel
  }
  if (nodeRegistry.formSchemaOf(type)) {
    const panel = defineAsyncComponent(() => import('./SchemaDrivenPanel.vue'))
    cache.set(type, panel)
    return panel
  }
  return undefined
}

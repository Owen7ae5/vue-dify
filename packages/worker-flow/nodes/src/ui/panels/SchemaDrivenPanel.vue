<script setup lang="ts">
import { computed } from 'vue'
import { FormRenderer } from '@mg/worker-flow-nodes/ui/_base/schema'
import { PanelShell } from '@mg/worker-flow-nodes/ui/_base/panel'
import { usePanelHost } from '@mg/worker-flow-nodes/ui/_base/host/index'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'

defineOptions({ name: 'SchemaDrivenPanel' })

const host = usePanelHost()
const schema = computed(() => {
  const type = host.data.value?.type as BlockEnum | undefined
  return type ? nodeRegistry.formSchemaOf(type) : undefined
})
const model = computed(() => (host.data.value ?? {}) as Record<string, unknown>)

function onChange(next: Record<string, unknown>) {
  host.commit(next)
}
</script>

<template>
  <PanelShell v-if="schema">
    <FormRenderer :schema="schema" :model-value="model" @change="onChange" />
  </PanelShell>
</template>

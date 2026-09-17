<script setup lang="ts">
import { computed } from 'vue'
import FormRenderer from '@mg/worker-flow-forms/components/FormRenderer.vue'
import PanelShell from '@mg/worker-flow-forms/components/PanelShell.vue'
import { usePanelHost } from '@mg/worker-flow-forms/host/index'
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

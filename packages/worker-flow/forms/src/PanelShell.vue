<script setup lang="ts">
import PanelShell from './components/PanelShell.vue'

withDefaults(
  defineProps<{
    requireSelected?: boolean
    gap?: number
  }>(),
  {
    requireSelected: true,
    gap: 8,
  },
)
</script>
<template>
  <PanelShell :require-selected="requireSelected" :gap="gap">
    <slot />
  </PanelShell>
</template>

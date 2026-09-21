<script setup lang="ts">
import { computed } from 'vue'
import type { Component } from 'vue'
import { Asterisk, Braces, Brackets, FileText, Hash, Lock, Text, ToggleLeft } from '@lucide/vue'
import { VarType } from '@mg/worker-flow-core/types/workflow'

const props = withDefaults(
  defineProps<{
    type: VarType
    size?: number
  }>(),
  { size: 14 },
)

defineOptions({ name: 'VarTypeIcon' })

const ARRAY_TYPES: ReadonlySet<VarType> = new Set([
  VarType.array,
  VarType.arrayString,
  VarType.arrayNumber,
  VarType.arrayObject,
  VarType.arrayBoolean,
  VarType.arrayFile,
  VarType.arrayAny,
])

const ICONS: Partial<Record<VarType, Component>> = {
  [VarType.string]: Text,
  [VarType.number]: Hash,
  [VarType.integer]: Hash,
  [VarType.boolean]: ToggleLeft,
  [VarType.object]: Braces,
  [VarType.secret]: Lock,
  [VarType.file]: FileText,
  [VarType.any]: Asterisk,
}

const icon = computed(() => (ARRAY_TYPES.has(props.type) ? Brackets : (ICONS[props.type] ?? Text)))
</script>

<template>
  <component :is="icon" :size="size" class="var-type-icon" aria-hidden="true" />
</template>

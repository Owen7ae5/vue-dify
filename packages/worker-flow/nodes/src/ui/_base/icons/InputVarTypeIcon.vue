<script setup lang="ts">
import { computed } from 'vue'
import type { Component } from 'vue'
import {
  AlignLeft,
  Braces,
  FileText,
  Files,
  Hash,
  Library,
  Link,
  ListChecks,
  RefreshCw,
  Repeat,
  SquareCheck,
  TextCursorInput,
} from '@lucide/vue'
import { InputVarType } from '@mg/worker-flow-core/types/workflow'

const props = withDefaults(
  defineProps<{
    type: InputVarType
    size?: number
  }>(),
  { size: 14 },
)

defineOptions({ name: 'InputVarTypeIcon' })

const ICONS: Partial<Record<InputVarType, Component>> = {
  [InputVarType.textInput]: TextCursorInput,
  [InputVarType.paragraph]: AlignLeft,
  [InputVarType.select]: ListChecks,
  [InputVarType.number]: Hash,
  [InputVarType.url]: Link,
  [InputVarType.checkbox]: SquareCheck,
  [InputVarType.json]: Braces,
  [InputVarType.jsonObject]: Braces,
  [InputVarType.files]: Files,
  [InputVarType.singleFile]: FileText,
  [InputVarType.multiFiles]: Files,
  [InputVarType.contexts]: Library,
  [InputVarType.iterator]: Repeat,
  [InputVarType.loop]: RefreshCw,
}

const icon = computed(() => ICONS[props.type] ?? TextCursorInput)
</script>

<template>
  <component :is="icon" :size="size" class="input-var-type-icon" aria-hidden="true" />
</template>

<script setup lang="ts">
import { provideEditorStores } from '@mg/worker-flow-editor/stores/provide-editor-stores'
import { provideEditorPorts } from '@mg/worker-flow-editor/composables/provideEditorPorts'
import { provide, useSlots, watch } from 'vue'
import type { ThemeMode } from '@mg/worker-flow-editor/stores/theme/index'
import { LAYER_CONFIG_KEY } from '@mg/worker-flow-nodes/ui/surface/index'

/**
 * 运行时 props 必须写在本文件。从 index.type 导入时，嵌套的 `EditorReport`
 * 解析失败，Vue 会丢掉 report / redactSecrets，宿主回调永远进不来。
 */
const props = withDefaults(
  defineProps<{
    theme?: ThemeMode
    abstract?: boolean
    redactSecrets?: boolean
    report?: (event: { kind: string } & Record<string, unknown>) => void
  }>(),
  { abstract: false },
)

const emit = defineEmits<{
  'update:theme': [theme: ThemeMode]
}>()

defineOptions({ name: 'WorkflowConfigProvider' })

const stores = provideEditorStores({
  report: props.report,
  redactSecrets: props.redactSecrets,
})
const { theme: themeStore } = stores
provideEditorPorts(stores)
provide(LAYER_CONFIG_KEY, { teleported: true })

const slots = useSlots()
const RenderSlot = () => slots.default?.()

watch(
  () => props.theme,
  (next) => {
    if (next != null) themeStore.setTheme(next)
  },
  { immediate: true },
)

watch(
  () => themeStore.theme,
  (next) => {
    if (next !== props.theme) emit('update:theme', next)
  },
)
</script>

<template>
  <div v-if="!abstract" class="wf-config-provider wf-theme" :class="{ dark: themeStore.isDark }">
    <slot />
  </div>
  <RenderSlot v-else />
</template>

<style lang="scss" scoped>
.wf-config-provider {
  display: contents;
}
</style>

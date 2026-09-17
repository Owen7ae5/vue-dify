<script setup lang="ts">
import { computed } from 'vue'
import { ElButton } from 'element-plus'

const props = defineProps<{
  active?: boolean
  primary?: boolean
  disabled?: boolean
  title?: string
}>()

defineEmits<{
  click: []
}>()

const buttonType = computed(() => (props.primary || props.active ? 'primary' : 'default'))
</script>

<template>
  <ElButton
    native-type="button"
    size="small"
    :type="buttonType"
    :disabled="disabled"
    :title="title"
    @click="$emit('click')"
  >
    <slot />
  </ElButton>
</template>

<script setup lang="ts">
import type { BlockEnum, NodeByType } from '@mg/worker-flow-core/types/workflow'

// 上游 code/node.tsx 画布 body 为空；模板占位 span 不产生任何可见内容。
defineProps<{
  id: string
  data: NodeByType[typeof BlockEnum.Code]
}>()

defineOptions({ name: 'CodeNodeBody' })
</script>

<template>
  <span class="code-body--empty" />
</template>

<style scoped>
.code-body--empty {
  display: none;
}
</style>

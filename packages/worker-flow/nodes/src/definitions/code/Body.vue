<script setup lang="ts">
// 上游 code/node.tsx 画布 body 为空；模板占位 span 不产生任何可见内容。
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

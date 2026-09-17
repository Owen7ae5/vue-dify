<script setup lang="ts">
import { computed } from 'vue'
import { tryUsePanelHost } from '../../host/panel-host'

const props = defineProps<{
  field: string
  issues?: Array<{ level: string; message: string; code?: string }>
}>()

const host = tryUsePanelHost()
const issues = computed(
  () => props.issues ?? host?.issuesOfField(props.field) ?? [],
)
</script>

<template>
  <p
    v-for="(issue, index) in issues"
    :key="`${issue.code ?? issue.message}-${index}`"
    class="field-issue"
    :class="`field-issue--${issue.level}`"
  >
    {{ issue.message }}
  </p>
</template>

<style lang="scss" scoped>
.field-issue {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;

  &--error {
    color: var(--el-color-danger);
  }

  &--el-color-warning {
    color: var(--el-color-warning);
  }
}
</style>

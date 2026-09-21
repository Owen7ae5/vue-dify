<script setup lang="ts">
import { computed, ref, useSlots } from 'vue'
import { ElTooltip } from 'element-plus'
import { ChevronDown, CircleHelp } from '@lucide/vue'

const props = defineProps<{
  title: string
  isSubTitle?: boolean
  tooltip?: string
  supportFold?: boolean
  inline?: boolean
  required?: boolean
  warningDot?: boolean
}>()

defineOptions({ name: 'PanelField' })

const slots = useSlots()
// 与上游一致：supportFold 时初始为折叠态
const fold = ref(true)
const showBody = computed(() => Boolean(slots.default) && (!props.supportFold || !fold.value))

function toggleFold() {
  if (props.supportFold) fold.value = !fold.value
}
</script>

<template>
  <div class="panel-field" :class="{ 'panel-field--inline': inline }">
    <div
      class="panel-field__head"
      :class="{ 'panel-field__head--foldable': supportFold }"
      @click="toggleFold"
    >
      <div class="panel-field__title-wrap">
        <div class="panel-field__title" :class="{ 'panel-field__title--sub': isSubTitle }">
          <span v-if="warningDot" class="panel-field__warning-dot" />
          {{ title }}<span v-if="required" class="panel-field__required">*</span>
        </div>
        <ElTooltip v-if="tooltip" :content="tooltip" placement="top">
          <CircleHelp :size="12" class="panel-field__info" />
        </ElTooltip>
      </div>
      <div class="panel-field__ops">
        <slot name="operations" />
        <ChevronDown
          v-if="supportFold"
          :size="16"
          class="panel-field__fold"
          :style="{ transform: fold ? 'rotate(-90deg)' : 'rotate(0deg)' }"
        />
      </div>
    </div>
    <div v-if="showBody" class="panel-field__body" :class="{ 'panel-field__body--inline': inline }">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.panel-field--inline {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
}

.panel-field__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-field__head--foldable {
  cursor: pointer;
}

.panel-field__title-wrap {
  display: flex;
  align-items: center;
  height: 24px;
}

.panel-field__title {
  position: relative;
  font-size: 13px;
  font-weight: 600;
  text-transform: uppercase;
  color: var(--el-text-color-regular);
}

.panel-field__title--sub {
  font-size: 12px;
  font-weight: 500;
  color: var(--el-text-color-secondary);
}

.panel-field__warning-dot {
  position: absolute;
  top: 50%;
  left: -9px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--el-color-warning);
  transform: translateY(-50%);
}

.panel-field__required {
  margin-left: 2px;
  color: var(--el-color-danger);
}

.panel-field__info {
  margin-left: 4px;
  color: var(--el-text-color-secondary);
  cursor: help;
}

.panel-field__ops {
  display: flex;
  align-items: center;
}

.panel-field__fold {
  color: var(--el-text-color-secondary);
  transition: transform 0.15s;
}

.panel-field__body {
  margin-top: 4px;
}

.panel-field__body--inline {
  margin-top: 0;
}
</style>

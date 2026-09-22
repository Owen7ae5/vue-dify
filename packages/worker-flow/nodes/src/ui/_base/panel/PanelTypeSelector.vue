<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElPopover } from 'element-plus'
import { BetterCard } from '@mg/components'
import { Check, ChevronsUpDown } from '@lucide/vue'
import type { PanelTypeOption } from './types'

const props = defineProps<{
  options: PanelTypeOption[]
  placeholder?: string
  uppercase?: boolean
  readonly?: boolean
  showChecked?: boolean
}>()

const modelValue = defineModel<string>({ default: '' })

defineOptions({ name: 'PanelTypeSelector' })

const open = ref(false)
const empty = computed(() => modelValue.value === '')
const current = computed(() => props.options.find((item) => item.value === modelValue.value))

function pick(value: string) {
  open.value = false
  modelValue.value = value
}
</script>

<template>
  <ElPopover
    v-model:visible="open"
    trigger="click"
    placement="bottom-start"
    :width="120"
    :disabled="readonly"
    popper-class="panel-type-selector-popper"
  >
    <template #reference>
      <div
        class="panel-type-selector"
        :class="{ 'panel-type-selector--open': open, 'panel-type-selector--readonly': readonly }"
      >
        <span
          class="panel-type-selector__label"
          :class="{
            'panel-type-selector__label--uppercase': uppercase,
            'panel-type-selector__label--empty': empty,
          }"
          >{{ empty ? placeholder : current?.label }}</span
        >
        <ChevronsUpDown v-if="!readonly" :size="12" class="panel-type-selector__chevron" />
      </div>
    </template>
    <BetterCard
      class="panel-type-selector__menu"
      size="small"
      bordered
      shadow="always"
      :content-style="{ padding: '4px' }"
    >
      <div
        v-for="item in options"
        :key="item.value"
        class="panel-type-selector__item"
        :class="{ 'panel-type-selector__item--uppercase': uppercase }"
        @click="pick(item.value)"
      >
        <span>{{ item.label }}</span>
        <Check v-if="showChecked && item.value === modelValue" :size="16" />
      </div>
    </BetterCard>
  </ElPopover>
</template>

<style scoped>
.panel-type-selector {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 2px 0 4px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-regular);
  cursor: pointer;
  user-select: none;
}

.panel-type-selector:hover,
.panel-type-selector--open {
  background: var(--el-fill-color);
}

.panel-type-selector--readonly {
  cursor: default;
}

.panel-type-selector--readonly:hover {
  background: transparent;
}

.panel-type-selector__label--uppercase {
  text-transform: uppercase;
}

.panel-type-selector__label--empty {
  color: var(--el-text-color-secondary);
}

.panel-type-selector__chevron {
  color: var(--el-text-color-secondary);
}
</style>

<style>
.panel-type-selector-popper.el-popover {
  padding: 0;
  border: none;
  background: transparent;
  box-shadow: none;
}

.panel-type-selector-popper .panel-type-selector__menu {
  display: flex;
  flex-direction: column;
}

.panel-type-selector-popper .panel-type-selector__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 30px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-regular);
  cursor: pointer;
  user-select: none;
}

.panel-type-selector-popper .panel-type-selector__item:hover {
  background: var(--el-fill-color);
}

.panel-type-selector-popper .panel-type-selector__item--uppercase {
  text-transform: uppercase;
}
</style>

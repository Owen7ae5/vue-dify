<script setup lang="ts">
import { computed, h } from 'vue'
import { ElOption, ElSelect, ElTag } from 'element-plus'
import { InputVarTypeIcon } from '@mg/worker-flow-nodes/ui/_base/icons'
import { InputVarType } from '@mg/worker-flow-core/types/workflow'

type CatalogItem = { label: string; tag: string }

const props = defineProps<{
  options?: InputVarType[]
}>()

const CATALOG: Partial<Record<InputVarType, CatalogItem>> = {
  [InputVarType.textInput]: { label: '文本', tag: 'string' },
  [InputVarType.paragraph]: { label: '段落', tag: 'string' },
  [InputVarType.select]: { label: '下拉选项', tag: 'string' },
  [InputVarType.number]: { label: '数字', tag: 'number' },
  [InputVarType.url]: { label: 'URL', tag: 'string' },
  [InputVarType.singleFile]: { label: '单文件', tag: 'file' },
  [InputVarType.multiFiles]: { label: '文件列表', tag: 'array[file]' },
  [InputVarType.jsonObject]: { label: 'JSON', tag: 'object' },
  [InputVarType.checkbox]: { label: '复选框', tag: 'boolean' },
}

const DEFAULT_OPTIONS = Object.keys(CATALOG) as InputVarType[]

defineOptions({ name: 'PanelInputVarTypeSelect' })

const modelValue = defineModel<InputVarType>()

const displayOptions = computed(() => props.options ?? DEFAULT_OPTIONS)
const current = computed(() => (modelValue.value ? (CATALOG[modelValue.value] ?? null) : null))

const renderCurrentSuffix = () => {
  const tag = current.value?.tag
  return tag
    ? h(
        ElTag,
        { type: 'info', size: 'small', effect: 'plain' },
        {
          default: () => tag,
        },
      )
    : null
}
</script>

<template>
  <ElSelect
    v-model="modelValue"
    class="panel-input-var-type-select"
    :suffix-icon="renderCurrentSuffix"
    popper-class="wf-theme panel-input-var-type-select__popper"
  >
    <ElOption
      v-for="type in displayOptions"
      :key="type"
      :label="CATALOG[type]?.label ?? type"
      :value="type"
    >
      <div class="panel-input-var-type-select__option">
        <InputVarTypeIcon :type="type" class="panel-input-var-type-select__icon" />
        <span class="panel-input-var-type-select__label">{{ CATALOG[type]?.label ?? type }}</span>
        <ElTag type="info" effect="plain" size="small">{{ CATALOG[type]?.tag ?? '' }}</ElTag>
      </div>
    </ElOption>
    <template #prefix>
      <InputVarTypeIcon
        v-if="modelValue"
        :type="modelValue"
        class="panel-input-var-type-select__icon"
      />
    </template>
  </ElSelect>
</template>

<style scoped lang="scss">
.panel-input-var-type-select {
  &__option {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &__icon {
    color: var(--el-text-color-regular);
  }

  &__label {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &:deep(.el-select__caret) {
    width: auto;
    height: auto;
    transform: none !important;
    transition: none;
  }
}
</style>

<style lang="scss">
.wf-theme .panel-input-var-type-select__popper .el-select-dropdown__wrap {
  max-height: none !important;
}
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ElButton,
  ElCheckbox,
  ElForm,
  ElFormItem,
  ElInput,
  ElOption,
  ElPopover,
  ElSelect,
} from 'element-plus'
import { PencilIcon, Trash2Icon, TypeIcon } from '@lucide/vue'
import { popoverVisible } from '@mg/worker-flow-nodes/ui/surface/index'
import { InputVarType, type InputVar } from '@mg/worker-flow-core/types/workflow'
import type { InputVarType as InputVarTypeEnum } from '@mg/worker-flow-core/types/workflow'

const props = defineProps<{
  item: InputVar
  disabled?: boolean
}>()
const emit = defineEmits<{
  update: [value: InputVar]
  remove: []
}>()

const visible = ref(false)
const draft = ref<InputVar>({ ...props.item })

watch(
  () => visible.value,
  (open) => {
    if (open) draft.value = { ...props.item }
  },
)

const typeOptions = [
  { value: InputVarType.paragraph, label: '段落' },
  { value: InputVarType.textInput, label: '文本' },
  { value: InputVarType.number, label: '数字' },
  { value: InputVarType.select, label: '下拉选项' },
  { value: InputVarType.url, label: 'URL' },
  { value: InputVarType.singleFile, label: '文件' },
  { value: InputVarType.multiFiles, label: '文件列表' },
  { value: InputVarType.jsonObject, label: 'JSON 对象' },
  { value: InputVarType.checkbox, label: '复选框' },
]

const typeMap: Record<InputVarTypeEnum, { label: string; kind: string }> = {
  [InputVarType.paragraph]: { label: '段落', kind: 'string' },
  [InputVarType.textInput]: { label: '文本', kind: 'string' },
  [InputVarType.select]: { label: '下拉', kind: 'string' },
  [InputVarType.number]: { label: '数字', kind: 'number' },
  [InputVarType.url]: { label: 'URL', kind: 'string' },
  [InputVarType.files]: { label: '文件', kind: 'array[file]' },
  [InputVarType.singleFile]: { label: '文件', kind: 'file' },
  [InputVarType.multiFiles]: { label: '文件列表', kind: 'array[file]' },
  [InputVarType.json]: { label: 'JSON', kind: 'object' },
  [InputVarType.jsonObject]: { label: 'JSON 对象', kind: 'object' },
  [InputVarType.contexts]: { label: '上下文', kind: 'array[object]' },
  [InputVarType.iterator]: { label: '迭代器', kind: 'object' },
  [InputVarType.loop]: { label: '循环', kind: 'object' },
  [InputVarType.checkbox]: { label: '复选框', kind: 'boolean' },
}

const meta = computed(() => typeMap[props.item.type])
const maxLength = computed({
  get: () => (draft.value.max_length === undefined ? '' : String(draft.value.max_length)),
  set: (value: string) => {
    const n = value === '' ? undefined : Number(value)
    draft.value.max_length = n
  },
})
const defaultValue = computed({
  get: () => (draft.value.default === undefined ? '' : String(draft.value.default)),
  set: (value: string) => {
    draft.value.default = value === '' ? undefined : value
  },
})

function onVisible(open: boolean) {
  visible.value = open
}

function save() {
  emit('update', { ...draft.value })
  visible.value = false
}

function cancel() {
  visible.value = false
}

function onTypeChange(value: InputVarTypeEnum) {
  draft.value.type = value
}
</script>

<template>
  <div class="var-item">
    <div class="var-item__main">
      <TypeIcon :size="14" :stroke-width="2" class="var-item__icon" aria-hidden="true" />
      <span class="var-item__name">{{ item.variable }}</span>
      <span class="var-item__dot">·</span>
      <span class="var-item__label">{{ item.label }}</span>
    </div>
    <div class="var-item__actions">
      <span class="var-item__kind" title="类型">{{ meta.kind }}</span>
      <ElPopover
        v-bind="popoverVisible(visible, onVisible)"
        :disabled="disabled"
        placement="left"
        :show-arrow="false"
        :offset="8"
        :persistent="false"
        :hide-after="0"
        :show-after="0"
        trigger="click"
        width="300"
      >
        <template #reference>
          <ElButton
            native-type="button"
            text
            circle
            size="small"
            :disabled="disabled"
            class="var-item__action"
            aria-label="编辑"
          >
            <PencilIcon :size="14" :stroke-width="2" aria-hidden="true" />
          </ElButton>
        </template>
        <div class="var-item__popover">
          <h4 class="var-item__title">编辑变量</h4>
          <ElForm label-position="top" size="small">
            <ElFormItem label="字段类型">
              <ElSelect :model-value="draft.type" @update:model-value="onTypeChange">
                <ElOption
                  v-for="opt in typeOptions"
                  :key="opt.value"
                  :label="opt.label"
                  :value="opt.value"
                />
              </ElSelect>
            </ElFormItem>
            <ElFormItem label="变量名称">
              <ElInput v-model="draft.variable" />
            </ElFormItem>
            <ElFormItem label="显示名称">
              <ElInput v-model="draft.label" />
            </ElFormItem>
            <ElFormItem label="最大长度">
              <ElInput v-model="maxLength" />
            </ElFormItem>
            <ElFormItem label="默认值">
              <ElInput v-model="defaultValue" placeholder="请输入" />
            </ElFormItem>
            <ElFormItem>
              <ElCheckbox v-model="draft.required">必填</ElCheckbox>
            </ElFormItem>
          </ElForm>
          <div class="var-item__footer">
            <ElButton native-type="button" size="small" @click="cancel">取消</ElButton>
            <ElButton native-type="button" type="primary" size="small" @click="save">保存</ElButton>
          </div>
        </div>
      </ElPopover>
      <ElButton
        native-type="button"
        text
        circle
        size="small"
        :disabled="disabled"
        class="var-item__danger"
        aria-label="删除"
        @click="emit('remove')"
      >
        <Trash2Icon :size="14" :stroke-width="2" aria-hidden="true" />
      </ElButton>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.var-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  background: var(--el-bg-color);

  &__main {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  &__icon {
    flex-shrink: 0;
    color: var(--el-color-primary);
  }

  &__name,
  &__label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    line-height: 20px;
    color: var(--el-text-color-primary);
  }

  &__name {
    font-weight: 600;
  }

  &__dot {
    flex-shrink: 0;
    color: var(--el-text-color-secondary);
  }

  &__label {
    color: var(--el-text-color-secondary);
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  &__kind {
    padding: 2px 6px;
    border-radius: 4px;
    background: var(--el-fill-color-light);
    font-size: 11px;
    color: var(--el-text-color-secondary);
  }

  &__action,
  &__danger {
    width: 24px;
    height: 24px;
    color: var(--el-text-color-secondary);

    &:hover {
      color: var(--el-color-primary);
    }
  }

  &__danger:hover {
    color: var(--el-color-danger);
  }

  &__popover {
    padding: 4px;
  }

  &__title {
    margin: 0 0 12px;
    font-size: 14px;
    font-weight: 600;
  }

  &__footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 12px;
  }
}
</style>

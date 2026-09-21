<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ElButton,
  ElCheckbox,
  ElDialog,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElSelect,
} from 'element-plus'
import { InputVarType } from '@mg/worker-flow-core/types/workflow'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'

const props = defineProps<{
  items: InputVar[]
}>()

const emit = defineEmits<{
  confirm: [item: InputVar, target: number | 'add']
}>()

const editing = defineModel<number | 'add' | null>({ default: null })

defineOptions({ name: 'PanelInputVarDialog' })

const types = [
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

function emptyVar(): InputVar {
  return { variable: '', label: '', type: InputVarType.paragraph, required: true }
}

const draft = ref<InputVar>(emptyVar())

watch(editing, (value) => {
  if (value === 'add') {
    draft.value = emptyVar()
    return
  }
  if (typeof value === 'number') {
    const item = props.items[value]
    if (!item) return
    draft.value = { ...item, options: item.options ? [...item.options] : undefined }
  }
})

const optionsText = computed({
  get: () => (draft.value.options ?? []).join(', '),
  set: (raw: string) => {
    draft.value = {
      ...draft.value,
      options: raw
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    }
  },
})

const showOptions = computed(() => draft.value.type === InputVarType.select)
const showMaxLength = computed(
  () => draft.value.type === InputVarType.textInput || draft.value.type === InputVarType.paragraph,
)

function close() {
  editing.value = null
}

function confirm() {
  const target = editing.value
  if (target === null) return
  const name = draft.value.variable.trim()
  if (!name) {
    ElMessage.error('变量名不能为空')
    return
  }
  const dup = props.items.some((item, i) => item.variable === name && i !== target)
  if (dup) {
    ElMessage.error(`变量名重复：${name}`)
    return
  }
  emit('confirm', { ...draft.value, variable: name }, target)
  close()
}
</script>

<template>
  <ElDialog
    :model-value="editing !== null"
    :title="editing === 'add' ? '添加变量' : '编辑变量'"
    width="420px"
    append-to-body
    @update:model-value="close"
    @closed="close"
  >
    <ElFormItem label="变量名">
      <ElInput v-model="draft.variable" placeholder="变量名" />
    </ElFormItem>
    <ElFormItem label="显示名称">
      <ElInput v-model="draft.label" placeholder="可选" />
    </ElFormItem>
    <ElFormItem label="类型">
      <ElSelect v-model="draft.type">
        <ElOption
          v-for="option in types"
          :key="option.value"
          :label="option.label"
          :value="option.value"
        />
      </ElSelect>
    </ElFormItem>
    <ElFormItem v-if="showOptions" label="选项">
      <ElInput v-model="optionsText" placeholder="逗号分隔，如：红, 绿, 蓝" />
    </ElFormItem>
    <ElFormItem v-if="showMaxLength" label="最大长度">
      <ElInput
        :model-value="draft.max_length"
        type="number"
        @update:model-value="draft.max_length = $event ? Number($event) : undefined"
      />
    </ElFormItem>
    <ElFormItem>
      <ElCheckbox v-model="draft.required">必填</ElCheckbox>
    </ElFormItem>
    <template #footer>
      <ElButton @click="close">取消</ElButton>
      <ElButton type="primary" @click="confirm">确定</ElButton>
    </template>
  </ElDialog>
</template>

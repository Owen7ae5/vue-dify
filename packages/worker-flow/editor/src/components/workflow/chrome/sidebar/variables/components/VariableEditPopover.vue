<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElButton, ElForm, ElFormItem, ElInput, ElOption, ElPopover, ElSelect } from 'element-plus'
import { Plus } from '@lucide/vue'
import { VarType } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowVariable } from '@mg/worker-flow-core/types/workflow'
import { createNodeId } from '@mg/worker-flow-core/utils/id'
import { popoverVisible, useLayerConfig } from '@mg/worker-flow-nodes/ui/surface/index'
import { layerPopperClass } from '@mg/worker-flow-nodes/ui/surface/ep'
import { BetterCard } from '@mg/components'
import { useThemeStore } from '@mg/worker-flow-editor/stores/theme/store'
const props = defineProps<{
  addLabel: string
  types: Array<{ value: VarType | 'llm'; label: string }>
  editing?: WorkflowVariable | null
}>()

const emit = defineEmits<{
  save: [value: WorkflowVariable]
  close: []
}>()

const open = ref(false)
const { teleported } = useLayerConfig()
const theme = useThemeStore()
const name = ref('')
const value = ref('')
const valueType = ref<VarType | 'llm'>(VarType.string)
const description = ref('')

const isEdit = computed(() => Boolean(props.editing))

function resetDraft(source?: WorkflowVariable | null) {
  name.value = source?.name ?? ''
  value.value = source?.value ?? ''
  valueType.value = source?.value_type ?? VarType.string
  description.value = source?.description ?? ''
}

watch(
  () => props.editing,
  (next) => {
    if (next) {
      resetDraft(next)
      open.value = true
    }
  },
)

function onVisible(visible: boolean) {
  open.value = visible
  if (visible && !props.editing) resetDraft()
  if (!visible) {
    resetDraft()
    emit('close')
  }
}

function save() {
  const trimmed = name.value.trim()
  if (!trimmed) return
  emit('save', {
    id: props.editing?.id ?? createNodeId(),
    name: trimmed,
    value: value.value,
    value_type: valueType.value,
    description: description.value,
  })
  open.value = false
  resetDraft()
  emit('close')
}
</script>

<template>
  <ElPopover
    v-bind="popoverVisible(open, onVisible)"
    placement="left-start"
    :width="420"
    :teleported="teleported"
    trigger="click"
    :hide-after="0"
    :show-after="0"
    :show-arrow="false"
    :offset="20"
    :popper-class="layerPopperClass(theme.isDark)"
  >
    <template #reference>
      <ElButton native-type="button" type="primary" class="variable-edit-popover__trigger">
        <Plus :size="16" />
        {{ addLabel }}
      </ElButton>
    </template>
    <BetterCard
      :title="isEdit ? '编辑变量' : '添加变量'"
      size="medium"
      closable
      :header-style="{ paddingBottom: '0' }"
      @close="onVisible(false)"
    >
      <ElForm class="variable-edit-popover" label-position="top" @submit.prevent="save">
        <ElFormItem label="名称">
          <ElInput v-model="name" placeholder="变量名" />
        </ElFormItem>
        <ElFormItem label="类型">
          <ElSelect v-model="valueType" :teleported="false">
            <ElOption
              v-for="option in types"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="默认值">
          <ElInput
            v-model="value"
            :type="valueType === VarType.secret ? 'password' : 'text'"
            :show-password="valueType === VarType.secret"
            placeholder="默认值"
          />
        </ElFormItem>
        <ElFormItem label="描述">
          <ElInput v-model="description" placeholder="可选" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <div class="variable-edit-popover__footer">
          <ElButton native-type="button" text @click="onVisible(false)">取消</ElButton>
          <ElButton native-type="button" type="primary" @click="save">保存</ElButton>
        </div>
      </template>
    </BetterCard>
  </ElPopover>
</template>

<style lang="scss" scoped>
.variable-edit-popover {
  display: grid;
  gap: 16px;

  &__title {
    font-size: 14px;
    color: var(--el-text-color-primary);
  }

  &__footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }

  :deep(.el-form-item) {
    margin-bottom: 0;
  }

  :deep(.el-input),
  :deep(.el-select) {
    width: 100%;
  }
}
</style>

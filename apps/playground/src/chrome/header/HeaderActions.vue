<script setup lang="ts">
import {
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElMessage,
  // ElUpload,
  // type UploadFile,
  // type UploadInstance,
} from 'element-plus'
import { ref } from 'vue'
import ToolbarButton from './ToolbarButton.vue'
import { useGraphActions, useWorkflowDsl, useWorkflowTheme } from '@mg/worker-flow-editor'
import { layerPopperClass, useLayerConfig } from '@mg/worker-flow-nodes/ui/surface/index'
import { PERF_FIXTURE_YAML } from '../../lib/perf'
import { WORKFLOW_TEMPLATES } from '../../lib/workflow-templates'

const actions = useGraphActions()
const dsl = useWorkflowDsl()
const { isDark } = useWorkflowTheme()
const { teleported } = useLayerConfig()
// const uploadRef = ref<UploadInstance | null>(null)
const templatesOpen = ref(false)

function onVisible(open: boolean) {
  templatesOpen.value = open
}

function loadTemplate(id: string | number | object) {
  const item = WORKFLOW_TEMPLATES.find((t) => t.id === id)
  if (!item) return
  try {
    dsl.importDsl(item.yaml)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '加载模版失败')
  }
}

function loadPerfFixture() {
  try {
    dsl.importDsl(PERF_FIXTURE_YAML)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '加载性能测试失败')
  }
}

// function onImport(file: UploadFile) {
//   const raw = file.raw
//   if (!raw) return
//   const reader = new FileReader()
//   reader.onload = () => {
//     try {
//       dsl.importDsl(typeof reader.result === 'string' ? reader.result : '')
//     } catch (error) {
//       ElMessage.error(error instanceof Error ? error.message : '导入失败')
//     }
//   }
//   reader.readAsText(raw)
//   uploadRef.value?.clearFiles()
// }

// function onExport() {
//   dsl.downloadDsl()
// }
</script>

<template>
  <div class="header-actions">
    <ToolbarButton @click="actions.resetToStart">新建</ToolbarButton>
    <ElDropdown
      trigger="click"
      placement="bottom-end"
      :show-arrow="false"
      :teleported="teleported"
      :persistent="false"
      :hide-timeout="0"
      :show-timeout="0"
      :popper-class="layerPopperClass(isDark)"
      @command="loadTemplate"
      @visible-change="onVisible"
    >
      <ToolbarButton :active="templatesOpen">模版</ToolbarButton>
      <template #dropdown>
        <ElDropdownMenu class="header-actions__templates">
          <ElDropdownItem disabled class="header-actions__label">本地模版</ElDropdownItem>
          <ElDropdownItem
            v-for="item in WORKFLOW_TEMPLATES"
            :key="item.id"
            :command="item.id"
            class="header-actions__item"
          >
            <strong>{{ item.name }}</strong>
            <!-- <span>{{ item.desc }}</span> -->
          </ElDropdownItem>
        </ElDropdownMenu>
      </template>
    </ElDropdown>
    <ToolbarButton
      title="加载 agent_match 平铺静态 DSL（含中部 Iteration/Loop）"
      @click="loadPerfFixture"
    >
      性能测试
    </ToolbarButton>
    <!-- <ElUpload
      ref="uploadRef"
      class="header-actions__import"
      action="#"
      accept=".yml,.yaml"
      :auto-upload="false"
      :show-file-list="false"
      :on-change="onImport"
    >
      <ToolbarButton>导入 DSL</ToolbarButton>
    </ElUpload>
    <ToolbarButton primary @click="onExport">导出 DSL</ToolbarButton> -->
  </div>
</template>

<style lang="scss" scoped>
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;

  &__import {
    display: inline-flex;

    :deep(.el-upload) {
      display: inline-flex;
    }
  }

  &__templates {
    padding: 8px 6px;
    overflow-y: auto;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color);
    border-radius: 10px;
    box-shadow: var(--el-box-shadow);
  }

  &__label {
    margin: 0;
    padding: 4px 10px 6px;
    color: var(--el-text-color-secondary);
    font-size: 11px;
    line-height: 16px;
    cursor: default;
    opacity: 1;

    &:hover {
      background: transparent;
      color: var(--el-text-color-secondary);
    }
  }

  &__item {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    height: auto;
    padding: 8px 10px;
    border-radius: 8px;
    color: var(--el-text-color-primary);
    line-height: normal;

    strong {
      font-size: 13px;
      font-weight: 600;
      line-height: 20px;
    }

    span {
      color: var(--el-text-color-secondary);
      font-size: 12px;
      line-height: 18px;
    }

    &:hover {
      background: var(--el-fill-color-darker);
    }
  }
}
</style>

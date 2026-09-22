<script setup lang="ts">
import { DownloadIcon } from '@lucide/vue'
import { ElButton } from 'element-plus'
import { ContextMenu } from '../../menu'
import { useWorkflowImageExport } from '@mg/worker-flow-editor/stores/image-export/index'
import { BetterCard } from '@mg/components'
import {
  IMAGE_EXPORT_SECTIONS,
  IMAGE_FORMATS,
  IMAGE_FORMAT_LABEL,
} from '@mg/worker-flow-core/domain/canvas'
import type { PopoverBox } from '@mg/worker-flow-core/domain/chrome'
import type { ExportScope, ImageFormat } from '@mg/worker-flow-core/domain/canvas'

defineProps<{
  anchor: PopoverBox
}>()

const emit = defineEmits<{
  close: []
}>()

const { exportingImage, exportImage } = useWorkflowImageExport()

function pick(format: ImageFormat, scope: ExportScope) {
  void exportImage({ format, scope }).catch(() => undefined)
}
</script>

<template>
  <ContextMenu
    :x="anchor.x"
    :y="anchor.y"
    :anchor="anchor"
    placement="right"
    :offset="8"
    ignore="[data-operator-more-trigger]"
    @close="emit('close')"
  >
    <BetterCard
      data-popover
      data-context-menu
      size="small"
      bordered
      shadow="always"
      :segmented="{ content: true }"
      :content-style="{ padding: '8px' }"
    >
      <template #header>
        <div class="export-image-menu__head">
          <DownloadIcon :size="16" :stroke-width="1.75" aria-hidden="true" />
          <span>导出图片</span>
        </div>
      </template>
      <div class="export-image-menu">
        <template v-for="(section, index) in IMAGE_EXPORT_SECTIONS" :key="section.scope">
          <div v-if="index > 0" class="export-image-menu__sep" />
          <div class="export-image-menu__label">{{ section.label }}</div>
          <ElButton
            v-for="format in IMAGE_FORMATS"
            :key="`${section.scope}-${format}`"
            native-type="button"
            text
            class="export-image-menu__item"
            :disabled="exportingImage"
            @click="pick(format, section.scope)"
          >
            {{ IMAGE_FORMAT_LABEL[format] }}
          </ElButton>
        </template>
      </div>
    </BetterCard>
  </ContextMenu>
</template>

<style lang="scss" scoped>
@use '../../style/menu-fields.scss' as menu;

.export-image-menu {
  @include menu.shell;

  &__item {
    @include menu.item;
  }

  &__label {
    @include menu.label;
  }

  &__sep {
    @include menu.sep;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 4px;
    color: var(--el-text-color-primary);
    font-size: 13px;
    line-height: 20px;
    font-weight: 500;

    svg {
      display: block;
      width: 16px;
      height: 16px;
      color: var(--el-text-color-secondary);
    }
  }
}
</style>

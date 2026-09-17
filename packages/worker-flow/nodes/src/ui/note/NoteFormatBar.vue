<script setup lang="ts">
import { ref } from 'vue'
import { useEventListener } from '@vueuse/core'
import { LinkIcon, ListIcon } from '@lucide/vue'
import { ElButton, ElTooltip } from 'element-plus'
import { useNoteCommands } from '@mg/worker-flow-nodes/ui/note-editor/lexical/commands'
import {
  NOTE_FONT_SIZE_BTN_WIDTH,
  NOTE_FONT_SIZES,
  NOTE_SEP_MARGIN_X,
  NOTE_SEP_SIZE,
  NOTE_TOOL_SIZE,
  NOTE_TOOLBAR_GAP,
} from '@mg/worker-flow-core/constants/workflow'
import { useEditorChromeUi } from '@mg/worker-flow-nodes/ui/surface/index'

const emit = defineEmits<{
  edit: []
}>()

const { closeMenus } = useEditorChromeUi()
const {
  editor,
  store: editorStore,
  handleCommand,
  handleFontSize,
  preserveSelection,
} = useNoteCommands()
const canFormat = Boolean(editor)
const sizesOpen = ref(false)

function closeSizes() {
  sizesOpen.value = false
}

function withEdit(run: () => void) {
  emit('edit')
  run()
}

function onCommand(type: 'bold' | 'italic' | 'strikethrough' | 'link' | 'bullet') {
  withEdit(() => handleCommand(type))
}

function pickSize(key: string) {
  withEdit(() => handleFontSize(key))
  closeSizes()
}

function openSizes() {
  const already = sizesOpen.value
  closeSizes()
  if (already) return
  closeMenus()
  withEdit(() => preserveSelection())
  sizesOpen.value = true
}

function currentSizeLabel() {
  return NOTE_FONT_SIZES.find((item) => item.key === editorStore.fontSize)?.label ?? '小'
}

useEventListener(
  window,
  'pointerdown',
  (event: PointerEvent) => {
    if (!sizesOpen.value) return
    if (event.target instanceof Element && event.target.closest('.note-toolbar')) return
    closeSizes()
  },
  { capture: true },
)
</script>

<template>
  <span v-if="canFormat" class="note-format-bar">
    <span class="note-format-bar__sep" />
    <span class="note-format-bar__anchor">
      <ElButton
        native-type="button"
        text
        class="note-format-bar__tool note-format-bar__tool--size"
        data-popover-trigger
        aria-label="字号"
        title="字号"
        :aria-expanded="sizesOpen"
        @click="openSizes"
      >
        <span class="note-format-bar__aa">Aa</span>
        <span class="note-format-bar__size-label">{{ currentSizeLabel() }}</span>
        <span class="note-format-bar__caret" />
      </ElButton>
      <div v-if="sizesOpen" class="note-format-bar__size-menu note-format-bar__flyout" data-popover>
        <ElButton
          v-for="item in NOTE_FONT_SIZES"
          :key="item.key"
          native-type="button"
          text
          class="note-format-bar__size-item"
          :style="{ fontSize: item.key }"
          :class="{ 'note-format-bar__size-item--on': item.key === editorStore.fontSize }"
          @click="pickSize(item.key)"
        >
          {{ item.label }}
        </ElButton>
      </div>
    </span>
    <span class="note-format-bar__sep" />
    <ElTooltip content="加粗" placement="top" :show-after="180">
      <ElButton
        native-type="button"
        text
        class="note-format-bar__tool"
        :class="{ 'note-format-bar__tool--on': editorStore.selectedIsBold }"
        aria-label="加粗"
        @click="onCommand('bold')"
      >
        <b>B</b>
      </ElButton>
    </ElTooltip>
    <ElTooltip content="斜体" placement="top" :show-after="180">
      <ElButton
        native-type="button"
        text
        class="note-format-bar__tool"
        :class="{ 'note-format-bar__tool--on': editorStore.selectedIsItalic }"
        aria-label="斜体"
        @click="onCommand('italic')"
      >
        <i>I</i>
      </ElButton>
    </ElTooltip>
    <ElTooltip content="删除线" placement="top" :show-after="180">
      <ElButton
        native-type="button"
        text
        class="note-format-bar__tool"
        :class="{ 'note-format-bar__tool--on': editorStore.selectedIsStrikeThrough }"
        aria-label="删除线"
        @click="onCommand('strikethrough')"
      >
        <s>S</s>
      </ElButton>
    </ElTooltip>
    <ElTooltip content="链接" placement="top" :show-after="180">
      <ElButton
        native-type="button"
        text
        class="note-format-bar__tool"
        :class="{ 'note-format-bar__tool--on': editorStore.selectedIsLink }"
        aria-label="链接"
        @click="onCommand('link')"
      >
        <LinkIcon :size="14" :stroke-width="1.75" aria-hidden="true" />
      </ElButton>
    </ElTooltip>
    <ElTooltip content="列表" placement="top" :show-after="180">
      <ElButton
        native-type="button"
        text
        class="note-format-bar__tool"
        :class="{ 'note-format-bar__tool--on': editorStore.selectedIsBullet }"
        aria-label="列表"
        @click="onCommand('bullet')"
      >
        <ListIcon :size="14" :stroke-width="1.75" aria-hidden="true" />
      </ElButton>
    </ElTooltip>
  </span>
</template>

<style lang="scss" scoped>
.note-format-bar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: v-bind('`${NOTE_TOOLBAR_GAP}px`');

  &__tool {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: v-bind('`${NOTE_TOOL_SIZE}px`');
    height: v-bind('`${NOTE_TOOL_SIZE}px`');
    min-width: v-bind('`${NOTE_TOOL_SIZE}px`');
    min-height: 0;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--el-text-color-secondary);
    cursor: pointer;

    &:hover {
      background: var(--el-fill-color-darker);
      color: var(--el-text-color-primary);
    }

    &--on {
      background: color-mix(in srgb, var(--el-color-primary) 18%, var(--el-bg-color));
      color: var(--el-color-primary);
    }

    svg {
      width: 14px;
      height: 14px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.4;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    &--size {
      width: v-bind('`${NOTE_FONT_SIZE_BTN_WIDTH}px`');
      min-width: v-bind('`${NOTE_FONT_SIZE_BTN_WIDTH}px`');
      padding: 0 8px 0 6px;
      gap: 4px;
      font-size: 12px;
      font-weight: 600;
    }
  }

  &__anchor {
    position: relative;
    display: inline-flex;
  }

  &__flyout {
    position: absolute;
    top: calc(100% + 8px);
    left: 0;
    z-index: 2;
  }

  &__aa {
    font-size: 13px;
  }

  &__size-label {
    font-size: 12px;
    font-weight: 500;
  }

  &__caret {
    width: 0;
    height: 0;
    border-left: 3px solid transparent;
    border-right: 3px solid transparent;
    border-top: 4px solid currentColor;
  }

  &__size-menu {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 64px;
    margin: 0;
    padding: 8px;
    border: 1px solid var(--el-border-color);
    border-radius: 10px;
    background: var(--el-bg-color);
    box-shadow: var(--el-box-shadow);
  }

  &__size-item {
    height: auto;
    min-height: 0;
    margin: 0;
    padding: 4px 8px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--el-text-color-secondary);
    line-height: 1.4;
    text-align: left;
    cursor: pointer;

    &:hover,
    &:focus,
    &--on {
      background: var(--el-fill-color-darker);
      color: var(--el-text-color-primary);
    }
  }

  &__sep {
    flex-shrink: 0;
    width: v-bind('`${NOTE_SEP_SIZE}px`');
    height: 14px;
    margin: 0 v-bind('`${NOTE_SEP_MARGIN_X}px`');
    background: var(--el-border-color);
  }
}
</style>

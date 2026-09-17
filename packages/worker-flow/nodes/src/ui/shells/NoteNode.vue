<script setup lang="ts">
import { computed, defineAsyncComponent, ref, useTemplateRef, watch } from 'vue'
import { useEventListener } from '@vueuse/core'
import { useVueFlow } from '@vue-flow/core'
import NoteToolbar from '@mg/worker-flow-nodes/ui/note/NoteToolbar.vue'
import { renderNoteHtml } from '@mg/worker-flow-nodes/ui/note-editor/document/render-html'
import { noteEditorSource } from '@mg/worker-flow-nodes/ui/note-editor/document/serialize'
import '@mg/worker-flow-nodes/ui/note-editor/theme/theme.scss'
import { useNodeChrome, usePreviewResize } from '@mg/worker-flow-nodes/ui/surface/index'
import {
  NOTE_AUTHOR,
  NOTE_AUTHOR_GAP,
  NOTE_AUTHOR_LINE_HEIGHT,
  NOTE_BORDER_WIDTH,
  NOTE_MIN_HEIGHT,
  NOTE_MIN_WIDTH,
  NOTE_PAD_BOTTOM,
  NOTE_PAD_TOP,
  NOTE_PAD_X,
  NOTE_STRIPE_HEIGHT,
  hexFromNoteTheme,
  noteThemeFromHex,
} from '@mg/worker-flow-core/constants/workflow'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { NodeByType } from '@mg/worker-flow-core/types/workflow'
import { NoteClick, isNoteEditorChrome, isNoteFrame, resolveNoteClick } from './note-click'
import ResizeHandle from './ResizeHandle.vue'
import { useNoteTyping } from './useNoteTyping'

const props = defineProps<{
  id: string
  data: NodeByType[typeof BlockEnum.Note]
  selected?: boolean
}>()

const loadNoteEditorSession = () => import('./NoteEditorSession.vue')
const NoteEditorSession = defineAsyncComponent(loadNoteEditorSession)

const { actions, clicked, capabilities, onSelect } = useNodeChrome(() => props.id)
const { nodesSelectionActive } = useVueFlow()
const noteInteract = computed(() => capabilities.value.noteInteract)
const clickSelected = computed(
  () => noteInteract.value && clicked.value && !nodesSelectionActive.value,
)
const accent = computed(() => hexFromNoteTheme(props.data.theme))
const editorValue = computed(() => noteEditorSource(props.data))
const readonlyHtml = computed(() => renderNoteHtml(editorValue.value))
const editing = ref(false)
const sessionRef = useTemplateRef<{
  beginEdit: (point?: { x: number; y: number }) => void
}>('noteSession')
/** 跟会话是否挂上走，不跟 editing 走：异步 chunk 未到时拆只读 HTML 会闪空。 */
const sessionReady = computed(() => Boolean(sessionRef.value))
const rootRef = useTemplateRef<HTMLElement>('noteRoot')
const typing = useNoteTyping(() => props.id)

const { onResizeStart, onResize, onResizeEnd, consumeResizeGesture } = usePreviewResize(
  () => props.id,
)

let press = { x: 0, y: 0 }
let pressClicked = false

let pendingCaret: { x: number; y: number } | undefined

function enterEdit(point?: { x: number; y: number }) {
  if (!noteInteract.value || !clickSelected.value) return
  typing.begin()
  pendingCaret = point
  editing.value = true
}

watch(sessionRef, (session) => {
  if (!editing.value || !session) return
  session.beginEdit(pendingCaret)
})

function leaveEdit() {
  editing.value = false
  typing.commit()
}

function noteIntent(
  event: { clientX: number; clientY: number; target: EventTarget | null },
  resized: boolean,
) {
  return resolveNoteClick(event, press, {
    selected: pressClicked,
    resized,
    root: rootRef.value,
  })
}

function onPress(event: PointerEvent) {
  press = { x: event.clientX, y: event.clientY }
  pressClicked = clickSelected.value
  if (editing.value && !isNoteFrame(event.target)) event.stopPropagation()
}

/**
 * d3-drag 手抖 1px 就会吞掉原生 click，Vue Flow 吸附后 distance=0 又不补合成 click。
 * 未选中时在 pointerup 选中，不依赖随后那次可能到不了壳上的 click。
 */
function onRelease(event: PointerEvent) {
  if (!noteInteract.value || pressClicked) return
  if (noteIntent(event, false) === NoteClick.Select) onSelect()
}

function onClick(event: MouseEvent) {
  if (!noteInteract.value) return
  const intent = noteIntent(event, consumeResizeGesture())
  if (intent === NoteClick.Edit) enterEdit({ x: event.clientX, y: event.clientY })
  if (intent === NoteClick.Select && !pressClicked) onSelect()
}

function onEditorFocus() {
  if (clickSelected.value) editing.value = true
}

/** 传送浮层上的 pointerdown 先于 blur；relatedTarget 经常是 null。 */
let chromePointer = false

useEventListener(
  window,
  'pointerdown',
  (event: PointerEvent) => {
    chromePointer = editing.value && isNoteEditorChrome(event.target)
  },
  { capture: true },
)

function onEditorBlur(event: FocusEvent) {
  const stay = chromePointer || isNoteEditorChrome(event.relatedTarget)
  chromePointer = false
  if (stay) return
  leaveEdit()
}

watch(noteInteract, (live) => {
  if (!live) leaveEdit()
})

watch(
  clickSelected,
  (live) => {
    if (!live) {
      leaveEdit()
      return
    }
    if (!noteInteract.value) return
    void loadNoteEditorSession()
  },
  { immediate: true },
)
</script>

<template>
  <div
    ref="noteRoot"
    class="note-node"
    :class="{
      'note-node--selected': clickSelected,
      'note-node--clicked': clickSelected,
      'note-node--editing': editing,
      'note-node--inert': !noteInteract,
    }"
    :style="{
      '--note-accent': accent,
      minWidth: `${NOTE_MIN_WIDTH}px`,
      minHeight: `${NOTE_MIN_HEIGHT}px`,
      padding: `${NOTE_PAD_TOP}px ${NOTE_PAD_X}px ${NOTE_PAD_BOTTOM}px`,
      borderWidth: `${NOTE_BORDER_WIDTH}px`,
    }"
    @pointerdown="onPress"
    @pointerup="onRelease"
    @click.stop="onClick"
  >
    <div class="note-node__stripe" data-note-drag aria-hidden="true" />
    <NoteToolbar
      v-if="clickSelected && !sessionReady"
      compact
      :node-id="id"
      :color="accent"
      @color="actions.updateNodeData(id, { theme: noteThemeFromHex($event) }, BlockEnum.Note)"
      @edit="enterEdit()"
    />
    <NoteEditorSession
      v-if="editing"
      ref="noteSession"
      :id="id"
      :value="editorValue"
      :color="accent"
      :selected="clickSelected"
      @color="actions.updateNodeData(id, { theme: noteThemeFromHex($event) }, BlockEnum.Note)"
      @change="typing.onChange"
      @focus="onEditorFocus"
      @blur="onEditorBlur"
    />
    <div
      v-if="!sessionReady"
      class="note-node__body-wrap"
      :class="{ 'note-node__body-wrap--cover': editing }"
      data-note-edit
    >
      <!-- eslint-disable-next-line vue/no-v-html -- renderNoteHtml 已转义文本并白名单标签 -->
      <div v-if="readonlyHtml" class="note-node__readonly" v-html="readonlyHtml" />
      <div v-else class="note-node__readonly note-node__readonly--placeholder">输入注释...</div>
    </div>
    <div
      v-if="data.showAuthor"
      class="note-node__author"
      :style="{
        paddingTop: `${NOTE_AUTHOR_GAP}px`,
        lineHeight: `${NOTE_AUTHOR_LINE_HEIGHT}px`,
      }"
    >
      {{ data.author || NOTE_AUTHOR }}
    </div>
    <ResizeHandle
      v-if="noteInteract"
      :node-id="id"
      :min-width="NOTE_MIN_WIDTH"
      :min-height="NOTE_MIN_HEIGHT"
      @resize-start="onResizeStart"
      @resize="onResize"
      @resize-end="onResizeEnd"
    />
  </div>
</template>

<style lang="scss" scoped>
.note-node {
  position: relative;
  overflow: visible;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: color-mix(
    in srgb,
    var(--note-accent) 18%,
    color-mix(in srgb, var(--el-bg-color) 80%, transparent)
  );
  border: 1px solid transparent;
  border-radius: 12px;
  box-shadow: var(--el-box-shadow-lighter);
  color: var(--el-text-color-primary);
  cursor: grab;

  &:hover {
    box-shadow: var(--el-box-shadow-light);
  }

  &--selected,
  &--clicked {
    border-color: var(--note-accent);
    box-shadow: 0 0 0 1px var(--note-accent);

    &:hover {
      box-shadow:
        0 0 0 1px var(--note-accent),
        var(--el-box-shadow-light);
    }
  }

  &--editing {
    cursor: text;

    .note-node__stripe {
      cursor: grab;
    }
  }

  &--inert {
    cursor: default;
    pointer-events: none;

    &:hover {
      box-shadow: none;
    }
  }
}

.note-node__stripe {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  z-index: 1;
  height: v-bind('`${NOTE_STRIPE_HEIGHT}px`');
  background: var(--note-accent);
  border-radius: 11px 11px 0 0;
  pointer-events: auto;
  cursor: grab;
}

.note-node__body-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  cursor: grab;
  user-select: none;

  &--cover {
    position: absolute;
    inset: 0;
    z-index: 0;
    box-sizing: border-box;
    padding: inherit;
    pointer-events: none;
  }
}

.note-node__readonly {
  min-height: 18px;
  color: inherit;
  font-size: 12px;
  line-height: 18px;
  word-break: break-word;

  &--placeholder {
    color: var(--el-text-color-secondary);
  }
}

.note-node__author {
  margin-top: auto;
  padding-right: 16px;
  align-self: flex-start;
  color: var(--el-text-color-secondary);
  font-size: 11px;
}
</style>

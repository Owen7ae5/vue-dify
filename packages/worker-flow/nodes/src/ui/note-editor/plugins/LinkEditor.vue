<script setup lang="ts">
import { TOGGLE_LINK_COMMAND } from '@lexical/link'
import { mergeRegister } from '@lexical/utils'
import { CLICK_COMMAND, COMMAND_PRIORITY_LOW } from 'lexical'
import { useLexicalComposer } from '../lexical/composer'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { ElButton, ElInput, ElPopover } from 'element-plus'
import { BetterCard } from '@mg/components'
import {
  layerPopperClass,
  popoverVisible,
  virtualTrigger,
} from '@mg/worker-flow-nodes/ui/surface/ep'
import { useEditorChromeUi, useLayerConfig } from '@mg/worker-flow-nodes/ui/surface/index'
import { isNoteHref } from '../document/render-html'
import { syncLinkAnchor, useNoteEditorContext } from '../lexical/context'

const editor = useLexicalComposer()
const store = useNoteEditorContext()
const chromeUi = useEditorChromeUi()
const { teleported } = useLayerConfig()
const draft = ref('')

const linkBox = computed(() => {
  const el = store.linkAnchorElement
  if (!el) return null
  const rect = el.getBoundingClientRect()
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
})

function getClickedLinkElement(target: EventTarget | null) {
  return target instanceof HTMLElement
    ? target.closest<HTMLElement>('.note-editor-theme_link')
    : null
}

function close() {
  syncLinkAnchor(store)
  store.linkOperatorShow = false
}

function cancel() {
  if (!store.linkOperatorShow && !store.selectedLinkUrl) {
    unlink()
    return
  }
  close()
}

function save() {
  const url = draft.value.trim()
  if (url && !isNoteHref(url)) {
    chromeUi.flashNotice('无效的链接地址')
    return
  }
  editor.dispatchCommand(TOGGLE_LINK_COMMAND, url)
  close()
}

function unlink() {
  editor.dispatchCommand(TOGGLE_LINK_COMMAND, null)
  close()
}

function editLink() {
  store.linkOperatorShow = false
}

function openLink() {
  const url = draft.value.trim() || store.selectedLinkUrl
  if (url) window.open(url, '_blank', 'noopener,noreferrer')
}

watch(
  () => store.selectedLinkUrl,
  (url) => {
    draft.value = url
  },
  { immediate: true },
)

onMounted(() => {
  const unregister = mergeRegister(
    editor.registerUpdateListener(() => {
      window.setTimeout(() => {
        if (store.selectedIsLink) {
          syncLinkAnchor(store, true)
          store.linkOperatorShow = Boolean(store.selectedLinkUrl)
        } else {
          close()
        }
      })
    }),
    editor.registerCommand(
      CLICK_COMMAND,
      (payload) => {
        window.setTimeout(() => {
          const clicked = getClickedLinkElement(payload.target)
          const clickedUrl = clicked?.getAttribute('href') || store.selectedLinkUrl
          if (clicked && clickedUrl) {
            if (payload.metaKey || payload.ctrlKey) {
              window.open(clickedUrl, '_blank', 'noopener,noreferrer')
              return
            }
            store.selectedLinkUrl = clickedUrl
            store.selectedIsLink = true
            syncLinkAnchor(store, clicked)
            store.linkOperatorShow = true
            return
          }
          if (store.selectedIsLink) {
            if ((payload.metaKey || payload.ctrlKey) && store.selectedLinkUrl) {
              window.open(store.selectedLinkUrl, '_blank', 'noopener,noreferrer')
              return
            }
            syncLinkAnchor(store, true)
            store.linkOperatorShow = Boolean(store.selectedLinkUrl)
          } else {
            close()
          }
        })
        return Boolean(getClickedLinkElement(payload.target))
      },
      COMMAND_PRIORITY_LOW,
    ),
  )
  onUnmounted(unregister)
})

function onVisible(open: boolean) {
  if (!open) cancel()
}

const triggerRef = computed(() =>
  virtualTrigger(linkBox.value ?? { x: 0, y: 0, width: 0, height: 0 }),
)
</script>

<template>
  <ElPopover
    v-bind="popoverVisible(Boolean(store.linkAnchorElement), onVisible)"
    virtual-triggering
    :virtual-ref="triggerRef"
    placement="top"
    :show-arrow="false"
    :offset="4"
    :teleported="teleported"
    :persistent="false"
    :hide-after="0"
    :show-after="0"
    trigger="click"
    width="auto"
    :popper-class="layerPopperClass(chromeUi.isDark.value)"
  >
    <BetterCard
      v-if="store.linkAnchorElement"
      class="link-editor nodrag nopan nowheel"
      data-popover
      size="small"
      bordered
      shadow="always"
      :content-style="{ padding: '6px 8px' }"
      @mousedown.stop
    >
      <div class="link-editor__bar">
        <template v-if="!store.linkOperatorShow">
          <ElInput
            v-model="draft"
            class="link-editor__url"
            size="small"
            placeholder="https://"
            autofocus
            @keydown.enter.prevent.stop="save"
            @keydown.escape.prevent.stop="cancel"
          />
          <ElButton native-type="button" text class="link-editor__ok" @click="save">确定</ElButton>
        </template>
        <template v-else>
          <ElButton
            native-type="button"
            text
            class="link-editor__action"
            title="打开链接"
            @click="openLink"
          >
            打开
          </ElButton>
          <span class="link-editor__url-text" :title="draft">{{ draft }}</span>
          <ElButton
            native-type="button"
            text
            class="link-editor__action"
            title="编辑"
            @click.stop="editLink"
          >
            编辑
          </ElButton>
          <ElButton
            native-type="button"
            text
            class="link-editor__action"
            title="取消链接"
            @click="unlink"
          >
            取消链接
          </ElButton>
        </template>
      </div>
    </BetterCard>
  </ElPopover>
</template>

<style lang="scss" scoped>
.link-editor {
  max-width: min(360px, calc(100vw - 16px));
}

.link-editor__bar {
  display: flex;
  align-items: center;
  gap: 6px;
}

.link-editor__url {
  width: 180px;

  :deep(.el-input__wrapper) {
    padding: 4px 8px;
    background: transparent;
    box-shadow: 0 0 0 1px var(--el-border-color) inset;
  }

  :deep(.el-input__inner) {
    height: 22px;
    color: var(--el-text-color-primary);
    font-size: 12px;
  }
}

.link-editor__url-text {
  max-width: 160px;
  overflow: hidden;
  color: var(--el-color-primary);
  font-size: 12px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.link-editor__ok,
.link-editor__action {
  height: auto;
  min-height: 0;
  margin: 0;
  padding: 4px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  font-weight: 400;
  cursor: pointer;

  &:hover {
    background: var(--el-fill-color-darker);
    color: var(--el-text-color-primary);
  }
}

.link-editor__ok {
  color: var(--el-color-primary);
}
</style>

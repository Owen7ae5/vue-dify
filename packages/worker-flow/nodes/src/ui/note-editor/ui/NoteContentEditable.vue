<script setup lang="ts">
import { mergeRegister } from '@lexical/utils'
import { useLexicalComposer } from '../lexical/composer'
import { onMounted, onUnmounted, useTemplateRef } from 'vue'

const props = defineProps<{
  placeholder?: string
}>()

const emit = defineEmits<{
  focus: [event: FocusEvent]
  blur: [event: FocusEvent]
}>()

const editor = useLexicalComposer()
const root = useTemplateRef<HTMLElement>('root')

function syncEditable(el: HTMLElement, live: boolean) {
  el.contentEditable = live ? 'true' : 'false'
  el.tabIndex = live ? 0 : -1
  el.setAttribute('aria-readonly', live ? 'false' : 'true')
}

onMounted(() => {
  const el = root.value
  if (!el) return
  editor.setRootElement(el)
  syncEditable(el, editor.isEditable())
  el.addEventListener('focus', onFocus)
  el.addEventListener('blur', onBlur)
  const unregister = mergeRegister(
    editor.registerEditableListener((live) => {
      syncEditable(el, live)
    }),
  )
  onUnmounted(() => {
    unregister()
    el.removeEventListener('focus', onFocus)
    el.removeEventListener('blur', onBlur)
    if (editor.getRootElement() === el) editor.setRootElement(null)
  })
})

function onFocus(event: FocusEvent) {
  if (!editor.isEditable()) {
    blurReadonlyRoot()
    return
  }
  emit('focus', event)
}

function blurReadonlyRoot() {
  const el = root.value
  if (el) {
    el.blur()
    return
  }
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur()
  }
}

function onBlur(event: FocusEvent) {
  emit('blur', event)
}
</script>

<template>
  <div
    ref="root"
    v-once
    class="note-editor__input"
    contenteditable="false"
    role="textbox"
    tabindex="-1"
    aria-readonly="true"
    spellcheck="false"
    :aria-placeholder="props.placeholder || '输入注释...'"
  />
</template>

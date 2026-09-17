import { mount, flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import NoteEditorProvider from '../ui/NoteEditorProvider.vue'
import NoteEditor from '../ui/NoteEditor.vue'

const SAMPLE = JSON.stringify({
  root: {
    children: [
      {
        children: [
          {
            detail: 0,
            format: 0,
            mode: 'normal',
            style: '',
            text: '你好世界',
            type: 'text',
            version: 1,
          },
        ],
        direction: 'ltr',
        format: '',
        indent: 0,
        type: 'paragraph',
        version: 1,
      },
    ],
    direction: 'ltr',
    format: '',
    indent: 0,
    type: 'root',
    version: 1,
  },
})

function mountEditor(value: string) {
  const changes: Array<{ text: string; desc: string }> = []
  const Host = defineComponent({
    setup() {
      return () =>
        h(NoteEditorProvider, { value }, () =>
          h(NoteEditor, {
            value,
            active: true,
            onChange: (next: { text: string; desc: string }) => {
              changes.push(next)
            },
          }),
        )
    },
  })
  const wrapper = mount(Host, {
    attachTo: document.body,
    global: {
      stubs: {
        LinkEditor: true,
        FormatDetector: true,
      },
    },
  })
  return { wrapper, changes }
}

describe('NoteEditor content on enter', () => {
  it('shows lexical JSON text in the contenteditable', async () => {
    const { wrapper, changes } = mountEditor(SAMPLE)
    await flushPromises()
    await nextTick()
    await new Promise((r) => setTimeout(r, 50))
    const root = wrapper.get('.note-editor__input').element as HTMLElement
    expect(root.textContent).toContain('你好世界')
    const emptied = changes.some((c) => !c.desc && !c.text)
    expect(emptied, `unexpected empty changes: ${JSON.stringify(changes)}`).toBe(false)
    wrapper.unmount()
  })

  it('imports plain text via ContentSync', async () => {
    const { wrapper } = mountEditor('纯文本注释')
    await flushPromises()
    await nextTick()
    await new Promise((r) => setTimeout(r, 50))
    const root = wrapper.get('.note-editor__input').element as HTMLElement
    expect(root.textContent).toContain('纯文本注释')
    wrapper.unmount()
  })
})

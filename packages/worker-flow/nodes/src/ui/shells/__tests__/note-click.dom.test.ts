import { describe, expect, it } from 'vitest'
import { isNoteEditSurface, isNoteEditorChrome } from '../note-click'

function mount(html: string) {
  const root = document.createElement('div')
  root.innerHTML = html
  document.body.append(root)
  return {
    query: (selector: string) => {
      const el = root.querySelector(selector)
      expect(el, `缺 ${selector}`).toBeTruthy()
      return el
    },
    remove: () => root.remove(),
  }
}

describe('isNoteEditSurface', () => {
  it('只把正文区算作编辑热区，作者和色条不算', () => {
    const tree = mount(`
      <div class="note-node">
        <div class="note-node__stripe" data-note-drag></div>
        <div class="note-node__body-wrap" data-note-edit>
          <div class="note-node__readonly"><p>正文</p></div>
        </div>
        <div class="note-node__author">作者</div>
      </div>
    `)

    expect(isNoteEditSurface(tree.query('.note-node__readonly'))).toBe(true)
    expect(isNoteEditSurface(tree.query('p'))).toBe(true)
    expect(isNoteEditSurface(tree.query('.note-node__stripe'))).toBe(false)
    expect(isNoteEditSurface(tree.query('.note-node__author'))).toBe(false)
    expect(isNoteEditSurface(tree.query('.note-node'))).toBe(false)
    tree.remove()
  })
})

describe('isNoteEditorChrome', () => {
  it('把工具栏、编辑器和链接浮层算作注释 Chrome', () => {
    const tree = mount(`
      <div class="note-toolbar">
        <button class="size" type="button"></button>
        <div class="palette" data-popover><button class="dot" type="button"></button></div>
      </div>
      <div class="note-editor"><div class="note-editor__input"></div></div>
      <div class="link-editor"><input class="url" /></div>
    `)

    expect(isNoteEditorChrome(tree.query('.size'))).toBe(true)
    expect(isNoteEditorChrome(tree.query('.dot'))).toBe(true)
    expect(isNoteEditorChrome(tree.query('.note-editor__input'))).toBe(true)
    expect(isNoteEditorChrome(tree.query('.url'))).toBe(true)
    tree.remove()
  })

  it('把传送到 body 的链接浮层算作注释 Chrome', () => {
    const tree = mount(`
      <div class="el-popper wf-layer-popper">
        <div class="link-editor" data-popover>
          <input class="url" />
        </div>
      </div>
    `)

    expect(isNoteEditorChrome(tree.query('.url'))).toBe(true)
    tree.remove()
  })

  it('画布空白或无关控件不算注释 Chrome', () => {
    const tree = mount(`
      <div class="vue-flow__pane"></div>
      <button class="unrelated" type="button">x</button>
    `)

    expect(isNoteEditorChrome(null)).toBe(false)
    expect(isNoteEditorChrome(tree.query('.vue-flow__pane'))).toBe(false)
    expect(isNoteEditorChrome(tree.query('.unrelated'))).toBe(false)
    tree.remove()
  })
})

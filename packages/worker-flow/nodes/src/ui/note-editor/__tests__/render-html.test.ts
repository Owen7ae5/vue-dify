import { describe, expect, it } from 'vitest'
import { escapeHref, isNoteHref, renderNoteHtml } from '../document/render-html'

const SAMPLE_STATE = JSON.stringify({
  root: {
    type: 'root',
    children: [
      {
        type: 'paragraph',
        children: [
          { type: 'text', text: '你好' },
          { type: 'text', text: '世界' },
        ],
      },
      {
        type: 'paragraph',
        children: [{ type: 'text', text: '第二行' }],
      },
    ],
  },
})

describe('note-editor/render-html', () => {
  it('validates http(s) hrefs and escapes them for html', () => {
    expect(isNoteHref('https://dify.ai')).toBe(true)
    expect(isNoteHref('http://dify.ai')).toBe(true)
    expect(isNoteHref('javascript:alert(1)')).toBe(false)
    expect(isNoteHref('www.dify.ai')).toBe(false)
    expect(isNoteHref('not a url')).toBe(false)
    expect(escapeHref('https://a.com?x="1"')).toContain('&quot;')
  })

  it('renders lexical json to escaped html for the readonly surface', () => {
    expect(renderNoteHtml(SAMPLE_STATE)).toBe(
      '<p class="note-editor-theme_paragraph">你好世界</p><p class="note-editor-theme_paragraph">第二行</p>',
    )
    expect(renderNoteHtml('hello\nworld')).toBe(
      '<p class="note-editor-theme_paragraph">hello</p><p class="note-editor-theme_paragraph">world</p>',
    )
    expect(renderNoteHtml('hello\n\nworld')).toBe(
      '<p class="note-editor-theme_paragraph">hello</p><p class="note-editor-theme_paragraph"><br></p><p class="note-editor-theme_paragraph">world</p>',
    )
    expect(renderNoteHtml('')).toBe('')
    expect(renderNoteHtml('<p>加<b>粗</b></p>')).toBe(
      '<p class="note-editor-theme_paragraph">加粗</p>',
    )
    const xss = JSON.stringify({
      root: {
        type: 'root',
        children: [
          {
            type: 'paragraph',
            children: [{ type: 'text', text: '<script>alert(1)</script>' }],
          },
        ],
      },
    })
    expect(renderNoteHtml(xss)).toBe(
      '<p class="note-editor-theme_paragraph">&lt;script&gt;alert(1)&lt;/script&gt;</p>',
    )
    expect(renderNoteHtml(xss)).not.toContain('<script>')
  })

  it('keeps empty paragraphs and soft line breaks', () => {
    const blank = JSON.stringify({
      root: {
        type: 'root',
        children: [
          { type: 'paragraph', children: [{ type: 'text', text: '上' }] },
          { type: 'paragraph', children: [] },
          {
            type: 'paragraph',
            children: [
              { type: 'text', text: '中' },
              { type: 'linebreak' },
              { type: 'text', text: '下' },
            ],
          },
        ],
      },
    })
    expect(renderNoteHtml(blank)).toBe(
      '<p class="note-editor-theme_paragraph">上</p><p class="note-editor-theme_paragraph"><br></p><p class="note-editor-theme_paragraph">中<br>下</p>',
    )
  })

  it('keeps safe links and drops javascript urls', () => {
    const withLink = JSON.stringify({
      root: {
        type: 'root',
        children: [
          {
            type: 'paragraph',
            children: [
              {
                type: 'link',
                url: 'https://dify.ai',
                children: [{ type: 'text', text: '站点' }],
              },
            ],
          },
        ],
      },
    })
    const evil = JSON.stringify({
      root: {
        type: 'root',
        children: [
          {
            type: 'paragraph',
            children: [
              {
                type: 'link',
                url: 'javascript:alert(1)',
                children: [{ type: 'text', text: 'x' }],
              },
            ],
          },
        ],
      },
    })
    expect(renderNoteHtml(withLink)).toContain('href="https://dify.ai"')
    expect(renderNoteHtml(withLink)).toContain('rel="noreferrer"')
    expect(renderNoteHtml(evil)).toBe('<p class="note-editor-theme_paragraph">x</p>')
    expect(renderNoteHtml(evil)).not.toContain('javascript:')
  })

  it('renders a cleared note as empty so the readonly placeholder can show', () => {
    const empty = JSON.stringify({
      root: { type: 'root', children: [{ type: 'paragraph', children: [] }] },
    })
    const list = JSON.stringify({
      root: {
        type: 'root',
        children: [
          {
            type: 'list',
            listType: 'bullet',
            children: [{ type: 'listitem', children: [] }],
          },
        ],
      },
    })
    expect(renderNoteHtml(empty)).toBe('')
    expect(renderNoteHtml(list)).toContain('<ul')
  })
})

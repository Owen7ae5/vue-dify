import { describe, expect, it } from 'vitest'
import {
  extractPlainText,
  isEmptyNoteValue,
  isLexicalEditorState,
  looksLikeHtml,
  normalizeEditorState,
  noteEditorSource,
  sameEditorState,
} from '../document/serialize'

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

describe('note-editor/serialize', () => {
  it('prefers lexical text then desc for the editor source', () => {
    expect(noteEditorSource({ text: SAMPLE_STATE, desc: 'plain' })).toBe(SAMPLE_STATE)
    expect(noteEditorSource({ desc: SAMPLE_STATE })).toBe(SAMPLE_STATE)
    expect(noteEditorSource({ text: 'hello' })).toBe('hello')
    expect(noteEditorSource({})).toBe('')
  })

  it('detects lexical json and html', () => {
    expect(isLexicalEditorState(SAMPLE_STATE)).toBe(true)
    expect(isLexicalEditorState('<p>hi</p>')).toBe(false)
    expect(looksLikeHtml('<p>hi</p>')).toBe(true)
    expect(looksLikeHtml('plain')).toBe(false)
  })

  it('normalizes editor state and rejects html', () => {
    expect(normalizeEditorState(SAMPLE_STATE)).toBe(JSON.stringify(JSON.parse(SAMPLE_STATE)))
    expect(normalizeEditorState('<p>hi</p>')).toBe('')
    expect(normalizeEditorState('')).toBe('')
  })

  it('treats equivalent lexical json as the same editor state', () => {
    const compact =
      '{"root":{"type":"root","children":[{"type":"paragraph","children":[{"type":"text","text":"加粗","format":1}]}]}}'
    const pretty = JSON.stringify(JSON.parse(compact), null, 2)
    expect(sameEditorState(compact, pretty)).toBe(true)
    expect(sameEditorState(compact, SAMPLE_STATE)).toBe(false)
    expect(sameEditorState('', '')).toBe(true)
    expect(sameEditorState(compact, '')).toBe(false)
  })

  it('keeps text format flags when normalizing editor state', () => {
    const formatted = JSON.stringify({
      root: {
        type: 'root',
        children: [
          {
            type: 'paragraph',
            children: [
              {
                type: 'text',
                text: '加粗',
                format: 1,
                style: 'font-size: 16px;',
              },
            ],
          },
        ],
      },
    })
    const parsed = JSON.parse(normalizeEditorState(formatted)) as {
      root: {
        children: Array<{
          children: Array<{ format: number; style: string; text: string }>
        }>
      }
    }
    expect(parsed.root.children[0]!.children[0]).toMatchObject({
      text: '加粗',
      format: 1,
      style: 'font-size: 16px;',
    })
    expect(extractPlainText(formatted)).toBe('加粗')
  })

  it('extracts plain text from lexical json and html', () => {
    expect(extractPlainText(SAMPLE_STATE)).toBe('你好世界\n第二行')
    expect(extractPlainText('<p>加<b>粗</b></p>')).toBe('加粗')
  })

  it('treats a single empty paragraph as no note content', () => {
    const empty = JSON.stringify({
      root: { type: 'root', children: [{ type: 'paragraph', children: [] }] },
    })
    const withBreak = JSON.stringify({
      root: {
        type: 'root',
        children: [{ type: 'paragraph', children: [{ type: 'linebreak' }] }],
      },
    })
    const list = JSON.stringify({
      root: {
        type: 'root',
        children: [
          { type: 'list', listType: 'bullet', children: [{ type: 'listitem', children: [] }] },
        ],
      },
    })
    expect(isEmptyNoteValue('')).toBe(true)
    expect(isEmptyNoteValue(empty)).toBe(true)
    expect(isEmptyNoteValue(withBreak)).toBe(true)
    expect(isEmptyNoteValue(SAMPLE_STATE)).toBe(false)
    expect(isEmptyNoteValue(list)).toBe(false)
  })
})

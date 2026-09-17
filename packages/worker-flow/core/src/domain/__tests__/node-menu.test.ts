import { describe, expect, it } from 'vitest'
import { nodeMenuEntries } from '@mg/worker-flow-core/domain/chrome/node-menu'

describe('domain/node-menu', () => {
  it('keeps shared copy/duplicate/delete and splits note-only author', () => {
    const node = nodeMenuEntries('node')
    const note = nodeMenuEntries('note')
    expect(node.map((item) => item.id)).toEqual([
      'change',
      'sep-edit',
      'copy',
      'duplicate',
      'sep-remove',
      'remove',
    ])
    expect(note.map((item) => item.id)).toEqual([
      'copy',
      'duplicate',
      'sep-author',
      'author',
      'sep-remove',
      'remove',
    ])
    expect(node.some((item) => item.type === 'item' && item.id === 'author')).toBe(false)
    expect(note.some((item) => item.type === 'item' && item.id === 'change')).toBe(false)
  })
})

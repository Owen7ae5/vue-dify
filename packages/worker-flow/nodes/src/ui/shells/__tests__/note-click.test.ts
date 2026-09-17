import { describe, expect, it } from 'vitest'
import { NoteClick, noteClickIntent, pointInsideBorder } from '../note-click'

describe('note-click', () => {
  const inside = {
    selected: true,
    dragDistance: 0,
    insideBorder: true,
    onEditSurface: true,
  }

  it('selects first and only edits on a second still click on the text surface', () => {
    expect(noteClickIntent({ ...inside, selected: false })).toBe(NoteClick.Select)
    expect(noteClickIntent(inside)).toBe(NoteClick.Edit)
    expect(noteClickIntent({ ...inside, dragDistance: 3 })).toBe(NoteClick.Edit)
    expect(noteClickIntent({ ...inside, dragDistance: 12 })).toBe(NoteClick.Ignore)
    expect(noteClickIntent({ ...inside, selected: false, dragDistance: 12 })).toBe(NoteClick.Ignore)
  })

  it('does not enter edit from resize, frame chrome, border, padding, or author', () => {
    expect(noteClickIntent({ ...inside, resized: true })).toBe(NoteClick.Ignore)
    expect(noteClickIntent({ ...inside, onFrame: true })).toBe(NoteClick.Select)
    expect(noteClickIntent({ ...inside, insideBorder: false })).toBe(NoteClick.Select)
    expect(noteClickIntent({ ...inside, onEditSurface: false })).toBe(NoteClick.Select)
  })

  it('treats the border stroke as outside the edit surface', () => {
    const box = { x: 0, y: 0, width: 100, height: 80 }
    const border = { top: 1, right: 1, bottom: 1, left: 1 }
    expect(pointInsideBorder({ x: 0, y: 40 }, box, border)).toBe(false)
    expect(pointInsideBorder({ x: 1, y: 40 }, box, border)).toBe(true)
    expect(pointInsideBorder({ x: 99, y: 40 }, box, border)).toBe(false)
    expect(pointInsideBorder({ x: 50, y: 0 }, box, border)).toBe(false)
    expect(pointInsideBorder({ x: 50, y: 1 }, box, border)).toBe(true)
    expect(pointInsideBorder({ x: 50, y: 79 }, box, border)).toBe(false)
  })
})

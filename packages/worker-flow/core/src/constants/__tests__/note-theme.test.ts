import { describe, expect, it } from 'vitest'
import {
  NOTE_THEME_HEX,
  NOTE_THEMES,
  NoteColor,
  hexFromNoteTheme,
  normalizeNoteTheme,
  noteThemeFromHex,
} from '../workflow'

describe('Note theme', () => {
  it('手册六色，历史 purple 收成 violet', () => {
    expect([...NOTE_THEMES]).toEqual(['blue', 'cyan', 'green', 'yellow', 'pink', 'violet'])
    expect(Object.keys(NOTE_THEME_HEX)).toEqual([...NOTE_THEMES])
    expect(normalizeNoteTheme('purple')).toBe('violet')
    expect(hexFromNoteTheme('purple')).toBe(NoteColor.violet)
    expect(hexFromNoteTheme('violet')).toBe('#7a5af8')
    expect(noteThemeFromHex(NoteColor.violet)).toBe('violet')
  })

  it('旧 gray 仍能上色，但不进色板', () => {
    expect(NOTE_THEMES).not.toContain('gray')
    expect(hexFromNoteTheme('gray')).toBe(NoteColor.gray)
    expect(normalizeNoteTheme('gray')).toBe('gray')
  })
})

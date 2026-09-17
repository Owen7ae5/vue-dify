import type { createThemeStore } from './store'

export type ThemeMode = 'light' | 'dark'

export type ThemeStore = ReturnType<typeof createThemeStore>

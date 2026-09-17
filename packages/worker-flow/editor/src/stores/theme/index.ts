import type { ThemeMode as ThemeModeType, ThemeStore } from './index.type'

export {
  ThemeMode,
  applyTheme,
  createThemeStore,
  peekThemeStore,
  resolveInitialTheme,
  useProvideThemeStore,
  useThemeStore,
} from './store'
export type { ThemeStore }
/** 与 `ThemeMode` 常量同名导出，供 `import { type ThemeMode }` 使用。 */
export type ThemeMode = ThemeModeType

import { computed, reactive, ref } from 'vue'
import useContext from '@mg/worker-flow-editor/stores/use-context'
import type { ThemeMode as ThemeModeKind } from './index.type'

export const ThemeMode = {
  Light: 'light',
  Dark: 'dark',
} as const

const STORAGE_KEY = 'wf-theme'

/** 与 `styles.css` `.wf-theme` / `.wf-theme.dark` 对齐；画布 prop 不能等 DOM class。 */
const THEME_PAINT = {
  [ThemeMode.Light]: {
    canvasBg: 'oklch(0.957 0.007 260.7)',
    dotColor: 'oklch(0.872 0.012 259.8)',
    minimapMask: 'oklch(0.957 0.007 260.7 / 70%)',
  },
  [ThemeMode.Dark]: {
    canvasBg: 'oklch(0.168 0.012 260.6)',
    dotColor: 'oklch(0.313 0.029 265.2)',
    minimapMask: 'oklch(0.168 0.012 260.6 / 70%)',
  },
} as const

/** 宿主读初始偏好（localStorage / 系统）。不写 DOM。 */
export function resolveInitialTheme(): ThemeModeKind {
  if (typeof window === 'undefined') return ThemeMode.Light
  const saved = window.localStorage.getItem(STORAGE_KEY)
  if (saved === ThemeMode.Light || saved === ThemeMode.Dark) return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? ThemeMode.Dark
    : ThemeMode.Light
}

/**
 * 宿主可选：在任意 `.wf-theme` 根上写 `.dark` + 持久化偏好（如顶栏壳）。
 * 编辑器内部不依赖此函数；外观走 `setTheme` / `:theme`（画布根 `.wf-theme.dark`）。
 */
export function applyTheme(theme: ThemeModeKind, root: Element = document.documentElement) {
  if (typeof document === 'undefined') return
  root.classList.add('wf-theme')
  root.classList.toggle('dark', theme === ThemeMode.Dark)
  if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, theme)
}

/**
 * 编辑器内主题态：只驱动本树（`.wf-theme` + `.dark` + 画布派生色）。
 * 不碰 `documentElement` / localStorage——宿主壳若要同色可 `applyTheme` 或自写 class。
 */
export function createThemeStore(initial: ThemeModeKind = ThemeMode.Light) {
  const theme = ref<ThemeModeKind>(initial)

  const isDark = computed(() => theme.value === ThemeMode.Dark)
  const paint = computed(() => THEME_PAINT[theme.value])
  const canvasBg = computed(() => paint.value.canvasBg)
  const dotColor = computed(() => paint.value.dotColor)
  const minimapNodeColor = computed(() => paint.value.dotColor)
  const minimapMaskColor = computed(() => paint.value.minimapMask)

  function setTheme(next: ThemeModeKind) {
    theme.value = next
  }

  function toggle() {
    setTheme(isDark.value ? ThemeMode.Light : ThemeMode.Dark)
  }

  return reactive({
    theme,
    isDark,
    canvasBg,
    dotColor,
    minimapNodeColor,
    minimapMaskColor,
    setTheme,
    toggle,
  })
}

const [provideThemeStore, injectThemeStore] = useContext(
  { name: 'ThemeStore', key: Symbol.for('mg.wf.ThemeStore') },
  createThemeStore,
)

export const useProvideThemeStore = provideThemeStore

export function peekThemeStore() {
  return injectThemeStore()
}

export function useThemeStore() {
  return injectThemeStore('useThemeStore')
}

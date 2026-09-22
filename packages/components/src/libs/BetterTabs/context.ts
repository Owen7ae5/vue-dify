import { inject, provide, type ComputedRef, type InjectionKey } from 'vue'
import type { CSSProperties } from 'vue'
import type {
  BetterTabName,
  BetterTabsMode,
  BetterTabsSize,
  BetterTabsTrigger,
  BetterTabsType,
} from './index.type'

const BETTER_TABS_CONTEXT_KEY: InjectionKey<BetterTabsContext> = Symbol.for(
  'migu:better-tabs',
) as InjectionKey<BetterTabsContext>

export type BetterTabsContext = {
  modelValue: ComputedRef<BetterTabName | undefined>
  mode: ComputedRef<BetterTabsMode>
  size: ComputedRef<BetterTabsSize>
  trigger: ComputedRef<BetterTabsTrigger>
  type: ComputedRef<BetterTabsType>
  color: ComputedRef<string | undefined>
  tabClass: ComputedRef<string | undefined>
  tabStyle: ComputedRef<CSSProperties | string | undefined>
  select: (name: BetterTabName) => void
  register: (name: BetterTabName) => void
  unregister: (name: BetterTabName) => void
  notifyLayout: () => void
}

export function useProvideBetterTabs(context: BetterTabsContext) {
  provide(BETTER_TABS_CONTEXT_KEY, context)
  return context
}

export function useInjectBetterTabs(): BetterTabsContext {
  const context = inject(BETTER_TABS_CONTEXT_KEY, null)
  if (!context) {
    throw new Error('BetterTab 必须放在 BetterTabs 内')
  }
  return context
}

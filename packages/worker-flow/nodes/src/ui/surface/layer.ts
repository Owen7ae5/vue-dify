import { type InjectionKey, inject } from 'vue'

export type LayerConfig = {
  /** 浮层是否挂载到 body；生产默认 true，测试默认 false 便于 find。 */
  teleported: boolean
}

export const LAYER_CONFIG_KEY: InjectionKey<LayerConfig> = Symbol('layer-config')

export function useLayerConfig(): LayerConfig {
  // 无 Provider 时（单测裸挂）默认 false，避免 VTU 找不到 popper 内容。
  return inject(LAYER_CONFIG_KEY, { teleported: false })
}

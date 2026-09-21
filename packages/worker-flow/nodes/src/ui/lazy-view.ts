import { defineAsyncComponent } from 'vue'
import type { Component } from 'vue'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'

type ViewLoader = () => Promise<{ default: unknown }>

/**
 * body / panel 共用的「按节点类型懒加载 + 缓存」工厂。
 * loaderOf 返回 undefined 时返回 undefined，由调用方回落（preview / schema）。
 */
export function createLazyView(loaderOf: (type: BlockEnum) => ViewLoader | undefined) {
  const cache = new Map<BlockEnum, Component>()
  return (type: BlockEnum): Component | undefined => {
    const cached = cache.get(type)
    if (cached) return cached
    const load = loaderOf(type)
    if (!load) return undefined
    const view = defineAsyncComponent(load as () => Promise<{ default: Component }>)
    cache.set(type, view)
    return view
  }
}

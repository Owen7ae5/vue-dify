import { computed, reactive } from 'vue'
import { isNodeType } from '@mg/worker-flow-core/types/node-data'
import type {
  BlockEnum,
  CommonNodeType,
  ListFieldKey,
  ListItemOf,
  NodeByType,
  NodeDataPatch,
} from '@mg/worker-flow-core/types/workflow'
import { isUnknownArray } from '@mg/worker-flow-core/utils/guards'
import { usePanelHost } from './panel-host'

function asNodeData(raw: Record<string, unknown> | null): CommonNodeType | null {
  if (!raw || typeof raw.type !== 'string') return null
  return raw as unknown as CommonNodeType
}

/**
 * 基于 PanelHost 的类型安全读写。替代 editor 的 useNodePanelCommit（面板侧）。
 */
export function usePanelCommit<K extends BlockEnum>(...types: [K, ...K[]]) {
  const host = usePanelHost()

  const data = computed<NodeByType[K] | null>(() => {
    const raw = asNodeData(host.data.value)
    for (const type of types) {
      if (isNodeType(raw, type)) return raw
    }
    return null
  })

  function commit(patch: NodeDataPatch<K>) {
    if (host.disabled?.value) return
    if (!host.nodeId.value) return
    const raw = asNodeData(host.data.value)
    if (import.meta.env.DEV && raw && !types.some((type) => isNodeType(raw, type))) {
      throw new Error(`usePanelCommit: 类型不匹配（期望 ${types.join('|')}，实际 ${raw.type}）`)
    }
    host.commit(patch as Record<string, unknown>)
  }

  function list<F extends ListFieldKey<K>>(field: F, create: () => ListItemOf<K, F>) {
    const items = computed(() => {
      const current = data.value
      const value: unknown = current ? current[field] : undefined
      return isUnknownArray(value) ? ([...value] as Array<ListItemOf<K, F>>) : []
    })

    function set(next: Array<ListItemOf<K, F>>) {
      commit({ [field]: next } as NodeDataPatch<K>)
    }

    function add(item?: ListItemOf<K, F>) {
      set([...items.value, item ?? create()])
    }

    function update(index: number, patch: Partial<ListItemOf<K, F>>) {
      const next = [...items.value]
      const current = next[index]
      next[index] =
        current && typeof current === 'object'
          ? { ...current, ...patch }
          : (patch as ListItemOf<K, F>)
      set(next)
    }

    function replace(index: number, item: ListItemOf<K, F>) {
      const next = [...items.value]
      next[index] = item
      set(next)
    }

    function remove(index: number) {
      set(items.value.filter((_, i) => i !== index))
    }

    return reactive({ items, set, add, update, replace, remove })
  }

  return { data, host, commit, list }
}

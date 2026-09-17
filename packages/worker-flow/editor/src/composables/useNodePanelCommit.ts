import { computed, reactive } from 'vue'
import {
  useGraphActions,
  type EditorGraphActions,
} from '@mg/worker-flow-editor/composables/useGraphActions'
import { useNodeData, type NodeDataDeps } from '@mg/worker-flow-editor/composables/useNodeData'
import { useUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import type {
  BlockEnum,
  ListFieldKey,
  ListItemOf,
  NodeDataPatch,
} from '@mg/worker-flow-core/types/workflow'
import { EditorMode } from '@mg/worker-flow-core/types/workflow'
import { isUnknownArray } from '@mg/worker-flow-core/utils/guards'

export type NodePanelCommitDeps = NodeDataDeps & {
  actions?: EditorGraphActions
}

/**
 * `types` 曾是个被忽略的 `_type` 参数，于是 K 只约束了 `commit`，`list()` 的键仍从全字段
 * 并集推导——LLM 面板可以 `list('cases')` 而编译通过。现在它同时喂给 `useNodeData`、
 * `ListFieldKey<K>` 与 `updateNodeData` 的 dev 断言，是承重参数。
 *
 * 一个面板服务多种节点时（`InputVarsField` 同时服务 Start 与 StartPlaceholder）必须把类型列全，
 * 漏一个会让 `data` 在那个类型上恒为 null，且首次提交就在 dev 期抛错。
 *
 * 写回：只更新 workflow 图（即时写回），不写 nodeConfig draft。
 */
export function useNodePanelCommit<K extends BlockEnum>(
  types: [K, ...K[]],
  deps?: NodePanelCommitDeps,
) {
  const ui = deps?.ui ?? useUiStore()
  const actions = deps?.actions ?? useGraphActions()
  const data = useNodeData(types, deps)

  function commit(patch: NodeDataPatch<K>) {
    if (ui.editorMode === EditorMode.Preview) return
    if (!ui.selectedNodeId) return
    actions.updateNodeData(ui.selectedNodeId, patch, types)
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

  return { data, ui, commit, list }
}

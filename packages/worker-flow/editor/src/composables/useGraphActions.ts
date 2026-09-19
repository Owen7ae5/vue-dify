/**
 * 画布命令门面。每次调用都新建闭包，Preview 快照必须放 history store。
 * 拖拽：`raiseNode` → `beginPreview` → 结束 `commitPreview` + `syncLayer`。
 * 嵌套手势只有打开 Preview 的那一层在结束时提交。
 *
 * 组装根应 `provideGraphActions()` 一次；同树内优先 inject，避免双实例拆开 Preview。
 */
import { inject, provide } from 'vue'
import type { InjectionKey } from 'vue'
import { GRAPH_ACTIONS_KEY } from '@mg/worker-flow-core/domain/ports'
import type { GraphActions } from '@mg/worker-flow-core/domain/ports'
import { createCommandActions } from './graph-actions/commands'
import { createIoActions } from './graph-actions/io'
import { createPreviewActions } from './graph-actions/preview'
import { useGraphSession, type GraphSessionDeps } from './graph-actions/session'

const key = GRAPH_ACTIONS_KEY as InjectionKey<GraphActions>

export function createGraphActions(deps?: GraphSessionDeps) {
  const session = useGraphSession(deps)
  const commands = createCommandActions(session)
  const preview = createPreviewActions(session)
  let dragOwned = false

  function undo() {
    if (!session.ui.capabilities.historyRecord) return
    session.undo()
  }

  function redo() {
    if (!session.ui.capabilities.historyRecord) return
    session.redo()
  }

  function jumpHistory(index: number) {
    if (!session.ui.capabilities.historyRecord) return
    session.jumpHistory(index)
  }

  const actions = {
    rules: session.rules,
    ...commands,
    ...createIoActions(session),
    ...preview,
    /** 拖拽拥有 Preview。子层（Note 缩放）不要再 begin，结束时才由拥有者 commit。 */
    beginNodeDrag(id: string) {
      if (!session.ui.capabilities.nodesDraggable) return
      commands.raiseNode(id)
      dragOwned = preview.beginPreview()
    },
    endNodeDrag() {
      if (dragOwned) preview.commitPreview()
      dragOwned = false
      commands.syncLayer()
    },
    undo,
    redo,
    jumpHistory,
    clearHistory: session.clearHistory,
  }

  Object.defineProperty(actions, 'rules', {
    value: session.rules,
    enumerable: false,
    writable: true,
    configurable: true,
  })

  return actions
}

export type EditorGraphActions = ReturnType<typeof createGraphActions>

export function provideGraphActions(deps?: GraphSessionDeps): EditorGraphActions {
  const actions = createGraphActions(deps)
  provide(key, actions as GraphActions)
  return actions
}

export function useGraphActions(): EditorGraphActions {
  const injected = inject(key, null)
  if (!injected) {
    throw new Error('GraphActions 未注入：请在 WorkflowConfigProvider 下使用节点/画布')
  }
  return injected as EditorGraphActions
}

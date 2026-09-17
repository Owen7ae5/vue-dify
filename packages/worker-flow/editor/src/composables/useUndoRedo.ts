import { useHistoryStore } from '@mg/worker-flow-editor/stores/history/index'

export function useUndoRedo() {
  const history = useHistoryStore()
  return {
    undo: history.undo,
    redo: history.redo,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    jump: history.jumpHistory,
  }
}

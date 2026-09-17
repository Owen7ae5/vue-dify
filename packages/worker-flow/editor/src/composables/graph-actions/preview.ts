/**
 * 手势 Preview。快照在 history store，不在这个闭包——`useGraphActions()` 每次调用
 * 都新建一份，Note 缩放和拖拽必须看见同一张「开始时的图」。
 * 只改宽高 / data，坐标由 vue-flow 改，提交时再收进图。
 */
import { isNoopDataPatch, withNodeSize } from '@mg/worker-flow-core/domain/graph'
import type { AnyNodePatch, WorkflowNode } from '@mg/worker-flow-core/types/workflow'
import type { GraphSession } from './session'

export function createPreviewActions(session: GraphSession) {
  const { workflow, history, liveGraph, currentGraph } = session

  /** 已有手势时不再拍快照，避免嵌套拖拽把未提交的打字冲掉。 */
  function beginPreview() {
    return history.beginPreview(currentGraph())
  }

  function previewNodeSize(id: string, width: number, height: number) {
    const node = workflow.nodes.find((item) => item.id === id)
    if (!node) return
    const next = withNodeSize(node, width, height)
    if (next === node) return
    workflow.mutateNodeInPlace(id, {
      width: next.width,
      height: next.height,
      style: next.style,
    })
  }

  function previewNodeData(id: string, patch: AnyNodePatch) {
    const node = workflow.nodes.find((item) => item.id === id)
    if (!node || isNoopDataPatch(node.data, patch)) return
    workflow.mutateNodeInPlace(id, {
      data: { ...node.data, ...patch } as WorkflowNode['data'],
    })
  }

  /** 有变化才打历史。live 仍可能带 lift，history 内部会按持久态比。 */
  function commitPreview() {
    history.commitPreview(liveGraph())
  }

  return {
    beginPreview,
    previewNodeSize,
    previewNodeData,
    commitPreview,
  }
}

import { isContainerType } from '@mg/worker-flow-core/domain/node-rules'
import type { BlockEnum, WorkflowGraph, WorkflowNode } from '@mg/worker-flow-core/types/workflow'
import { anyReplaced } from '@mg/worker-flow-core/utils/array'

export type ParentLockSnapshot = {
  id: string
  x: number
  y: number
  width?: number
  height?: number
  style?: Record<string, string>
}

export function snapshotParentLock(
  parent:
    | {
        id: string
        position: { x: number; y: number }
        width?: number
        height?: number
        style?: Record<string, string>
      }
    | null
    | undefined,
): ParentLockSnapshot | null {
  if (!parent) return null
  return {
    id: parent.id,
    x: parent.position.x,
    y: parent.position.y,
    width: parent.width,
    height: parent.height,
    style: parent.style ? { ...parent.style } : undefined,
  }
}

export function restoreParentLock(
  parent: {
    id: string
    position: { x: number; y: number }
    width?: number
    height?: number
    style?: Record<string, string>
  },
  lock: ParentLockSnapshot,
) {
  if (parent.id !== lock.id) return
  parent.position = { x: lock.x, y: lock.y }
  parent.width = lock.width
  parent.height = lock.height
  if (lock.style) parent.style = { ...lock.style }
}

/**
 * Vue Flow only updates a nested child's computedPosition while its wrapper is
 * mounted. `onlyRenderVisibleElements` unmounts children that leave the
 * viewport, so dragging a loop/iteration lets the parent keep moving while
 * child coordinates freeze. Remount then clamps that stale absolute point into
 * the parent's new box and the inner graph collapses.
 *
 * 整理布局 / 整图灌入镜头时同样会卸掉刚挪出旧视口的节点。边的 path 读的是
 * computedPosition，节点壳已经按新 `position` 画了，连线还停在旧坐标，看起来
 * 就是残影。这两帧关裁剪：截图、整图重布局。
 *
 * nested-scope 拖拽不能关裁剪：大图下关一次就会把视口外整表挂上。
 * 改钉该容器的子孙——vue-flow `getNodesInside` 对 `dragging` 开了
 * 逃逸口，离屏也保持挂载，computedPosition 才能跟着父盒走。
 */
export function shouldRenderOnlyVisibleElements(input: {
  capturingCanvas: boolean
  relayoutingCanvas?: boolean
  nodeCount?: number
}) {
  // 截图或重布局时关闭虚拟化
  if (input.capturingCanvas || input.relayoutingCanvas) return false

  // 小规模工作流（< 100节点）始终启用虚拟化，保持响应速度
  // 中等规模（100-300）启用虚拟化，当前已足够
  // 大规模（> 300）同样启用虚拟化，依赖 Vue Flow 的内置优化
  return true
}

/** 被拖的是容器，或本身已经在容器里。 */
export function isDraggingNestedScope(node: { parentNode?: string; data: { type: BlockEnum } }) {
  return Boolean(node.parentNode) || isContainerType(node.data.type)
}

type PinNode = Pick<WorkflowNode, 'id' | 'parentNode'> & { data: { type: BlockEnum } }

/**
 * 容器拖拽要钉住的子孙。子节点拖拽不必钉兄弟：父盒被 lock，remount 不会塌。
 * vue-flow 自己会给正在拖的那个节点打 `dragging`。
 */
export function nestedScopePinIds(nodes: readonly PinNode[], dragged: PinNode) {
  if (!isContainerType(dragged.data.type)) return []
  const childrenOf = new Map<string, string[]>()
  for (const node of nodes) {
    if (!node.parentNode) continue
    const list = childrenOf.get(node.parentNode)
    if (list) list.push(node.id)
    else childrenOf.set(node.parentNode, [node.id])
  }
  const ids: string[] = []
  const stack = [...(childrenOf.get(dragged.id) ?? [])]
  while (stack.length) {
    const id = stack.pop()
    if (id == null) break
    ids.push(id)
    const nested = childrenOf.get(id)
    if (nested) stack.push(...nested)
  }
  return ids
}

export function stripNestedScopePin<T extends WorkflowGraph>(graph: T): T {
  const nodes = graph.nodes.map((node) => {
    if (!node.dragging) return node
    const { dragging: _dragging, ...rest } = node
    return rest
  })
  if (!anyReplaced(graph.nodes, nodes)) return graph
  return { ...graph, nodes }
}

/** 呈现态钉住容器子孙。`persistLayers` / `cloneGraph` / DSL 不会带走 `dragging`。 */
export function withNestedScopePinned<T extends WorkflowGraph>(graph: T, dragId: string | null): T {
  const stripped = stripNestedScopePin(graph)
  if (!dragId) return stripped
  const dragged = stripped.nodes.find((node) => node.id === dragId)
  if (!dragged) return stripped
  const pin = new Set(nestedScopePinIds(stripped.nodes, dragged))
  if (!pin.size) return stripped
  const nodes = stripped.nodes.map((node) => {
    if (!pin.has(node.id) || node.dragging) return node
    return { ...node, dragging: true }
  })
  if (!anyReplaced(stripped.nodes, nodes)) return stripped
  return { ...stripped, nodes }
}

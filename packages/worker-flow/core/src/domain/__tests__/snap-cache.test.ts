import { describe, expect, it } from 'vitest'
import { otherBoxes, snapDrag } from '@mg/worker-flow-core/domain/canvas/snap'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { SnapSourceNode } from '@mg/worker-flow-core/domain/canvas/snap'
import type { WorkflowNode } from '@mg/worker-flow-core/types/workflow'

function node(id: string, x: number, y: number, extra: Partial<WorkflowNode> = {}): WorkflowNode {
  return {
    id,
    type: 'custom',
    position: { x, y },
    width: 240,
    height: 90,
    data: { type: BlockEnum.LLM, title: id, desc: '' },
    ...extra,
  }
}

describe('snapDrag 会话缓存', () => {
  it('传入预计算 otherBoxes 与当场计算的结果一致', () => {
    const nodes = [node('a', 80, 100), node('b', 400, 106)] as SnapSourceNode[]
    const dragged = [nodes[1]!]
    const byId = new Map(nodes.map((item) => [item.id, item]))
    const cached = otherBoxes(nodes, dragged, byId)
    expect(cached).toHaveLength(1)
    expect(snapDrag(nodes, dragged, 8, { otherBoxes: cached })).toEqual(snapDrag(nodes, dragged, 8))
  })
})

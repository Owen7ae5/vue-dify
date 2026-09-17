import { describe, expect, it } from 'vitest'
import {
  commandFromGraphs,
  snapshotCommand,
  WorkflowCommandType,
  withCommandAfter,
} from '@mg/worker-flow-core/domain/history'
import { addNodeAfter, createStartGraph } from '@mg/worker-flow-core/domain/graph'
import { persistLayers } from '@mg/worker-flow-core/domain/canvas'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

describe('WorkflowCommand', () => {
  it('添加节点走 add-node，apply / undo 只动那一组节点', () => {
    const before = persistLayers(createStartGraph('start-1'))
    const after = persistLayers(
      addNodeAfter(before, {
        type: BlockEnum.LLM,
        sourceId: 'start-1',
        nodeId: 'llm-1',
      }).graph,
    )
    const command = commandFromGraphs(before, after)
    expect(command.type).toBe(WorkflowCommandType.AddNode)
    expect(command.apply(before).nodes.map((node) => node.id)).toEqual(['start-1', 'llm-1'])
    expect(command.undo(after).nodes.map((node) => node.id)).toEqual(['start-1'])
  })

  it('改 data 走 update-node-data', () => {
    const before = persistLayers(createStartGraph('start-1'))
    const after = persistLayers({
      ...before,
      nodes: before.nodes.map((node) =>
        node.id === 'start-1' ? { ...node, data: { ...node.data, title: '入口' } } : node,
      ),
    })
    const command = commandFromGraphs(before, after)
    expect(command.type).toBe(WorkflowCommandType.UpdateNodeData)
    expect(command.apply(before).nodes[0]?.data.title).toBe('入口')
    expect(command.undo(after).nodes[0]?.data.title).toBe(before.nodes[0]?.data.title)
  })

  it('移动节点走 move-node', () => {
    const before = persistLayers(createStartGraph('start-1'))
    const after = persistLayers({
      ...before,
      nodes: before.nodes.map((node) =>
        node.id === 'start-1'
          ? { ...node, position: { x: node.position.x + 40, y: node.position.y } }
          : node,
      ),
    })
    const command = commandFromGraphs(before, after)
    expect(command.type).toBe(WorkflowCommandType.MoveNode)
    expect(command.apply(before).nodes[0]?.position.x).toBe((before.nodes[0]?.position.x ?? 0) + 40)
    expect(command.undo(after).nodes[0]?.position.x).toBe(before.nodes[0]?.position.x)
  })

  it('整图替换仍可用 snapshotCommand', () => {
    const before = persistLayers(createStartGraph('start-1'))
    const after = persistLayers(
      addNodeAfter(before, {
        type: BlockEnum.LLM,
        sourceId: 'start-1',
        nodeId: 'llm-1',
      }).graph,
    )
    const command = withCommandAfter(snapshotCommand('import-graph', before, after), after)
    expect(command.apply(before).nodes).toHaveLength(2)
    expect(command.undo(after).nodes).toHaveLength(1)
  })
})

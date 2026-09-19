import { describe, expect, it } from 'vitest'
import {
  classifyDataPatch,
  classifyHistoryEvent,
  HistoryEvent,
  historyEventLabel,
  historyItemLabel,
  listHistoryEntries,
} from '@mg/worker-flow-core/domain/history'
import {
  connectNodes,
  createStartGraph,
  patchNodeData,
  removeEdge,
  removeNode,
  withNodeSize,
  addNodeAfter,
} from '@mg/worker-flow-core/domain/graph'
import { getDefaultNodeData } from '@mg/worker-flow-core/domain/node-rules'
import { CUSTOM_NODE } from '@mg/worker-flow-core/constants/workflow'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowGraph, WorkflowNode } from '@mg/worker-flow-core/types/workflow'

function startGraph(): WorkflowGraph {
  return createStartGraph('start-1')
}

function withTitle(graph: WorkflowGraph, id: string, title: string): WorkflowGraph {
  return patchNodeData(graph, id, { title })
}

describe('domain/history', () => {
  it('classifies insert, delete, connect, and disconnect', () => {
    const start = startGraph()
    const added = addNodeAfter(start, {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    expect(classifyHistoryEvent(start, added).event).toBe(HistoryEvent.NodeAdd)

    const disconnected = removeEdge(added, added.edges[0]!.id)
    expect(classifyHistoryEvent(added, disconnected).event).toBe(HistoryEvent.EdgeDelete)

    const reconnected = connectNodes(disconnected, {
      source: 'start-1',
      target: 'llm-1',
    })
    expect(classifyHistoryEvent(disconnected, reconnected).event).toBe(HistoryEvent.NodeConnect)

    const deleted = removeNode(added, 'llm-1')
    expect(classifyHistoryEvent(added, deleted).event).toBe(HistoryEvent.NodeDelete)
  })

  it('classifies title, description, note, move, and resize', () => {
    const start = startGraph()
    expect(classifyHistoryEvent(start, withTitle(start, 'start-1', '入口')).event).toBe(
      HistoryEvent.NodeTitleChange,
    )
    expect(
      classifyHistoryEvent(start, patchNodeData(start, 'start-1', { desc: '说明' })).event,
    ).toBe(HistoryEvent.NodeDescriptionChange)

    const note: WorkflowNode = {
      id: 'note-1',
      type: CUSTOM_NODE,
      position: { x: 40, y: 40 },
      data: getDefaultNodeData(BlockEnum.Note),
    }
    const withNote = { ...start, nodes: [...start.nodes, note] }
    expect(classifyHistoryEvent(start, withNote).event).toBe(HistoryEvent.NoteAdd)
    const editedNote = patchNodeData(withNote, 'note-1', { text: 'hello' })
    expect(classifyHistoryEvent(withNote, editedNote).event).toBe(HistoryEvent.NoteChange)

    const moved: WorkflowGraph = {
      ...start,
      nodes: start.nodes.map((node) =>
        node.id === 'start-1'
          ? { ...node, position: { x: node.position.x + 20, y: node.position.y } }
          : node,
      ),
    }
    expect(classifyHistoryEvent(start, moved).event).toBe(HistoryEvent.NodeDragStop)

    const withLlm = addNodeAfter(start, {
      type: BlockEnum.LLM,
      sourceId: 'start-1',
      nodeId: 'llm-1',
    }).graph
    const withCode = addNodeAfter(withLlm, {
      type: BlockEnum.Code,
      sourceId: 'llm-1',
      nodeId: 'code-1',
    }).graph
    const organized: WorkflowGraph = {
      ...withCode,
      nodes: withCode.nodes.map((node) => ({
        ...node,
        position: { x: node.position.x + 40, y: node.position.y + 10 },
      })),
    }
    expect(classifyHistoryEvent(withCode, organized)).toEqual({
      event: HistoryEvent.LayoutOrganize,
    })

    const resized = {
      ...start,
      nodes: start.nodes.map((node) =>
        node.id === 'start-1' ? withNodeSize(node, 320, 180) : node,
      ),
    }
    expect(classifyHistoryEvent(start, resized).event).toBe(HistoryEvent.NodeResize)
  })

  it('lists future, current, then past with Dify step labels', () => {
    const items = listHistoryEntries(
      [{ event: HistoryEvent.NodeAdd, meta: { nodeTitle: 'LLM' } }],
      { event: HistoryEvent.NodeDelete },
      [{ event: HistoryEvent.NodeConnect }],
    )
    expect(items.map((item) => item.delta)).toEqual([1, 0, -1])
    expect(items[1]?.current).toBe(true)
    expect(historyItemLabel(items[1]!)).toBe('删除节点 (当前状态)')
    expect(historyItemLabel(items[2]!)).toBe('LLM 添加节点 (1 步后退)')
    expect(historyItemLabel(items[0]!)).toBe('连接节点 (1 步前进)')
    expect(
      historyItemLabel({
        delta: 0,
        current: true,
        event: HistoryEvent.LayoutOrganize,
        meta: { nodeTitle: 'LLM' },
      }),
    ).toBe('整理布局 (当前状态)')
    expect(listHistoryEntries([], undefined, [])).toEqual([])
    expect(historyEventLabel()).toBe('会话开始')
  })

  it('classifies data patches like Dify: only title/desc and non-text note fields record', () => {
    const start = startGraph().nodes[0]!
    expect(classifyDataPatch(start, { title: 'x' })?.event).toBe(HistoryEvent.NodeTitleChange)
    expect(classifyDataPatch(start, { desc: 'x' })?.event).toBe(HistoryEvent.NodeDescriptionChange)
    // 普通配置字段不进历史
    expect(classifyDataPatch(start, { variables: [] })).toBeNull()
    // title 混着其他字段也不进
    expect(classifyDataPatch(start, { title: 'x', variables: [] })).toBeNull()

    const note: WorkflowNode = {
      id: 'note-1',
      type: CUSTOM_NODE,
      position: { x: 40, y: 40 },
      data: getDefaultNodeData(BlockEnum.Note),
    }
    // Note 正文（Lexical 自管 undo）不进历史，非文本字段记 NoteChange
    expect(classifyDataPatch(note, { text: 'hello' })).toBeNull()
    expect(classifyDataPatch(note, { theme: 'cyan' })?.event).toBe(HistoryEvent.NoteChange)
  })
})

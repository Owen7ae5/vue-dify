import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'
import { withEditorStores } from '@mg/worker-flow-editor/stores/__tests__/with-editor-stores'
import { presentGraph } from '@mg/worker-flow-core/domain/canvas'
import { LAYER_LIFT } from '@mg/worker-flow-core/constants/workflow'

let useWorkflowStore: ReturnType<typeof withEditorStores>['use']['useWorkflowStore']
let useGraphActions: ReturnType<typeof withEditorStores>['use']['useGraphActions']
describe('canvas store bootstrap', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({ useWorkflowStore, useGraphActions, dispose: disposeStores } = withEditorStores().use)
  })
  afterEach(() => disposeStores?.())

  it('starts with an empty graph until hydrated', () => {
    expect(useWorkflowStore().nodes).toHaveLength(0)
  })
})

describe('canvas applySelection', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({ useWorkflowStore, useGraphActions, dispose: disposeStores } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('selects a node without replacing other node identities', () => {
    const canvas = useWorkflowStore()
    const target = canvas.nodes[0]
    expect(target).toBeTruthy()
    const before = new Map(canvas.nodes.map((node) => [node.id, node]))

    canvas.applySelection(target!.id)

    expect(canvas.nodes.find((node) => node.id === target!.id)?.selected).toBe(true)
    for (const node of canvas.nodes) {
      if (node.id === target!.id) continue
      expect(node).toBe(before.get(node.id))
    }
  })

  it('同一 id 再投影不替换 nodes 数组', () => {
    const canvas = useWorkflowStore()
    const start = canvas.nodes[0]!
    canvas.applySelection(start.id)
    const prev = canvas.nodes
    canvas.applySelection(start.id)
    expect(canvas.nodes).toBe(prev)
  })

  it('框选多选后投影单选，只改变化的节点对象', () => {
    const canvas = useWorkflowStore()
    const top = canvas.nodes.filter((node) => !node.parentNode)
    expect(top.length).toBeGreaterThanOrEqual(3)
    const first = top[0]!
    const second = top[1]!
    const third = top[2]!

    canvas.setGraph(
      presentGraph(
        {
          nodes: canvas.nodes.map((node) => ({
            ...node,
            selected: node.id === first.id || node.id === second.id,
          })),
          edges: canvas.edges,
          viewport: canvas.viewport,
        },
        [first.id, second.id],
      ),
    )
    expect(canvas.nodes.filter((node) => node.selected)).toHaveLength(2)

    const before = new Map(canvas.nodes.map((node) => [node.id, node]))
    canvas.applySelection(first.id)

    expect(canvas.nodes.find((node) => node.id === first.id)?.selected).toBe(true)
    expect(canvas.nodes.find((node) => node.id === second.id)?.selected).toBe(false)
    expect(canvas.nodes.find((node) => node.id === third.id)).toBe(before.get(third.id))
  })
})

describe('canvas layers', () => {
  let disposeStores: (() => void) | undefined
  beforeEach(() => {
    ;({ useWorkflowStore, useGraphActions, dispose: disposeStores } = withEditorStores().use)
    useGraphActions().importYaml(EXAMPLE_DSL)
  })
  afterEach(() => disposeStores?.())

  it('canvas select reuses the graph when the lift root does not change', () => {
    const canvas = useWorkflowStore()
    const actions = useGraphActions()
    const top = canvas.nodes.filter((node) => !node.parentNode)
    expect(top.length).toBeGreaterThanOrEqual(3)
    const first = top[0]!
    const second = top[1]!
    const third = top[2]!

    actions.selectNode(first.id)
    const nodesAfterFirst = canvas.nodes
    const thirdAfterFirst = canvas.nodes.find((node) => node.id === third.id)

    actions.selectNode(first.id)
    expect(canvas.nodes).toBe(nodesAfterFirst)

    actions.selectNode(second.id)
    expect(canvas.nodes.find((node) => node.id === third.id)).toBe(thirdAfterFirst)
  })

  it('raises a single dragged node above click-selected and restores click on stop', () => {
    const canvas = useWorkflowStore()
    const actions = useGraphActions()
    const top = canvas.nodes.filter((node) => !node.parentNode)
    expect(top.length).toBeGreaterThanOrEqual(2)
    const clicked = top[0]!
    const other = top[top.length - 1]!

    actions.selectNode(clicked.id)
    const untouched = top[1]!
    const untouchedBefore = canvas.nodes.find((node) => node.id === untouched.id)
    actions.raiseNode(other.id)

    const clickedDuring = canvas.nodes.find((node) => node.id === clicked.id)
    const otherDuring = canvas.nodes.find((node) => node.id === other.id)
    const untouchedDuring = canvas.nodes.find((node) => node.id === untouched.id)
    expect(otherDuring?.zIndex ?? 0).toBeGreaterThanOrEqual(2 * LAYER_LIFT)
    expect(otherDuring?.zIndex ?? 0).toBeGreaterThan(clickedDuring?.zIndex ?? 0)
    expect(clickedDuring?.zIndex ?? 0).toBeGreaterThanOrEqual(LAYER_LIFT)
    expect(clickedDuring?.zIndex ?? 0).toBeLessThan(2 * LAYER_LIFT)
    expect(untouchedDuring).toBe(untouchedBefore)
    expect(untouchedDuring?.zIndex ?? 0).toBeLessThan(LAYER_LIFT)

    actions.syncLayer(other.id)
    const clickedAfter = canvas.nodes.find((node) => node.id === clicked.id)
    const otherAfter = canvas.nodes.find((node) => node.id === other.id)
    expect(clickedAfter?.zIndex ?? 0).toBeGreaterThanOrEqual(LAYER_LIFT)
    expect(clickedAfter?.zIndex ?? 0).toBeGreaterThan(otherAfter?.zIndex ?? 0)
    expect(otherAfter?.zIndex ?? 0).toBeLessThan(LAYER_LIFT)
  })

  it('keeps the click-selected node above a multi-select drag', () => {
    const canvas = useWorkflowStore()
    const actions = useGraphActions()
    const top = canvas.nodes.filter((node) => !node.parentNode)
    expect(top.length).toBeGreaterThanOrEqual(2)
    const clicked = top[0]!
    const other = top[top.length - 1]!
    const extra = top[1]!

    actions.selectNode(clicked.id)
    const liveClicked = canvas.nodes.find((node) => node.id === clicked.id)
    const liveOther = canvas.nodes.find((node) => node.id === other.id)
    const liveExtra = canvas.nodes.find((node) => node.id === extra.id)
    const extraBefore = liveExtra
    if (liveClicked) liveClicked.selected = true
    if (liveOther) liveOther.selected = true
    if (liveExtra) liveExtra.selected = true

    actions.raiseNode(other.id)
    const clickedAfter = canvas.nodes.find((node) => node.id === clicked.id)
    const otherAfter = canvas.nodes.find((node) => node.id === other.id)
    const extraAfter = canvas.nodes.find((node) => node.id === extra.id)
    expect(clickedAfter?.zIndex ?? 0).toBeGreaterThanOrEqual(LAYER_LIFT)
    expect(clickedAfter?.zIndex ?? 0).toBeGreaterThan(otherAfter?.zIndex ?? 0)
    expect(otherAfter?.zIndex ?? 0).toBeLessThan(LAYER_LIFT)
    expect(extraAfter).toBe(extraBefore)
    expect(extraAfter?.zIndex ?? 0).toBeLessThan(LAYER_LIFT)
  })

  it('tracks incoming targets so prev-add does not scan the graph', () => {
    const canvas = useWorkflowStore()
    const actions = useGraphActions()
    const start = canvas.nodes[0]!
    actions.addNodeAfter(BlockEnum.LLM, start.id)
    const llm = canvas.nodes.find((node) => node.data.type === BlockEnum.LLM)
    expect(llm).toBeTruthy()
    expect(canvas.incomingTargets.has(llm!.id)).toBe(true)
  })

  it('indexes container children so minSize does not scan the whole graph', () => {
    const canvas = useWorkflowStore()
    const actions = useGraphActions()
    const start = canvas.nodes[0]!
    actions.addNodeAfter(BlockEnum.Iteration, start.id)
    const iter = canvas.nodes.find((node) => node.data.type === BlockEnum.Iteration)
    expect(iter).toBeTruthy()
    const children = canvas.childrenByParent.get(iter!.id)
    expect(children?.some((node) => node.data.type === BlockEnum.IterationStart)).toBe(true)
    expect(children?.every((node) => node.parentNode === iter!.id)).toBe(true)
    expect(children?.length).toBe(
      canvas.nodes.filter((node) => node.parentNode === iter!.id).length,
    )
  })

  it('raiseNode pins only the dragged container descendants', () => {
    const canvas = useWorkflowStore()
    const actions = useGraphActions()
    const start = canvas.nodes[0]!
    actions.addNodeAfter(BlockEnum.Iteration, start.id)
    actions.addNodeAfter(BlockEnum.LLM, start.id)
    const iter = canvas.nodes.find((node) => node.data.type === BlockEnum.Iteration)!
    const topLlm = canvas.nodes.find(
      (node) => node.data.type === BlockEnum.LLM && !node.parentNode,
    )!
    const nested = canvas.nodes.filter((node) => node.parentNode === iter.id)
    expect(nested.length).toBeGreaterThan(0)

    actions.raiseNode(iter.id)
    expect(
      canvas.nodes
        .filter((node) => node.dragging)
        .map((node) => node.id)
        .sort(),
    ).toEqual(nested.map((node) => node.id).sort())
    expect(canvas.nodes.find((node) => node.id === topLlm.id)?.dragging).toBeUndefined()

    actions.syncLayer()
    expect(canvas.nodes.every((node) => !node.dragging)).toBe(true)
  })
})

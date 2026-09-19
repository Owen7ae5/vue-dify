import { parseDsl } from '@mg/worker-flow-dsl'
import { SNAP_THRESHOLD, CUSTOM_EDGE } from '@mg/worker-flow-core/constants/workflow'
import { canConnect, wouldCreateCycle, otherBoxes, snapDrag } from '@mg/worker-flow-core'
import type { SnapSourceNode } from '@mg/worker-flow-core/domain/canvas/snap'
import type { WorkflowEdge, WorkflowGraph, WorkflowNode } from '@mg/worker-flow-core/types/workflow'
import perf500Yaml from '../yml/agent_match_schedule_v262_qwen_perf_500.yml?raw'

/** 模拟一段拖拽 / 连线手势。20 帧足够算单次均值，避免把全量测试拖过 4s。 */
const GESTURE_FRAMES = 20
/** vue-flow 每次 pointermove 只校验 1 个 handle；抽样即可得到单次代价。 */
const CONNECT_SAMPLE = 24

/** agent_match 平铺 + 中部 4×Iteration / 1×Loop。 */
export const PERF_NODE_COUNT = 539
export const PERF_CONTAINER_COUNT = 5
export const PERF_FIXTURE_YAML = perf500Yaml
/** README 性能表的规模档位。不足一档切片，超出整图平铺。 */
export const PERF_SIZES = [100, 250, 500, 750, 1000] as const

export type HotspotRow = {
  nodes: number
  edges: number
  snapUncachedMs: number
  snapUncachedPerCallMs: number
  snapCachedMs: number
  snapCachedPerCallMs: number
  connectSampleMs: number
  connectCalls: number
  connectPerCallMs: number
  cycleWorstMs: number
  cycleWorstPerCallMs: number
}

function asSnapNodes(graph: WorkflowGraph): SnapSourceNode[] {
  return graph.nodes as SnapSourceNode[]
}

function pickDragged(nodes: SnapSourceNode[]) {
  return nodes.find((node) => !node.parentNode && node.id !== nodes[0]?.id) ?? nodes.at(-1)
}

function sampleTargets(graph: WorkflowGraph, sourceId: string) {
  const others = graph.nodes.filter((node) => node.id !== sourceId)
  if (others.length <= CONNECT_SAMPLE) return others
  const stride = Math.max(1, Math.floor(others.length / CONNECT_SAMPLE))
  return others.filter((_, index) => index % stride === 0).slice(0, CONNECT_SAMPLE)
}

export function measureGraphHotspots(
  graph: WorkflowGraph,
  now: () => number = () => performance.now(),
): HotspotRow {
  const empty: HotspotRow = {
    nodes: graph.nodes.length,
    edges: graph.edges.length,
    snapUncachedMs: 0,
    snapUncachedPerCallMs: 0,
    snapCachedMs: 0,
    snapCachedPerCallMs: 0,
    connectSampleMs: 0,
    connectCalls: 0,
    connectPerCallMs: 0,
    cycleWorstMs: 0,
    cycleWorstPerCallMs: 0,
  }
  const nodes = asSnapNodes(graph)
  const dragged = pickDragged(nodes)
  const firstId = graph.nodes[0]?.id
  const lastId = graph.nodes.at(-1)?.id
  if (!dragged || !firstId || !lastId) return empty

  const byId = new Map(nodes.map((node) => [node.id, node]))
  const cached = otherBoxes(nodes, [dragged], byId)
  const moving = [dragged]

  const uncachedStarted = now()
  for (let index = 0; index < GESTURE_FRAMES; index++) {
    snapDrag(nodes, moving, SNAP_THRESHOLD)
  }
  const snapUncachedMs = now() - uncachedStarted

  const cachedStarted = now()
  for (let index = 0; index < GESTURE_FRAMES; index++) {
    snapDrag(nodes, moving, SNAP_THRESHOLD, { otherBoxes: cached })
  }
  const snapCachedMs = now() - cachedStarted

  const targets = sampleTargets(graph, dragged.id)
  const connectStarted = now()
  for (const node of targets) {
    canConnect(graph, dragged.id, node.id)
  }
  const connectSampleMs = now() - connectStarted
  const connectCalls = targets.length

  const cycleStarted = now()
  for (let index = 0; index < GESTURE_FRAMES; index++) {
    wouldCreateCycle(graph, lastId, firstId)
  }
  const cycleWorstMs = now() - cycleStarted

  return {
    nodes: graph.nodes.length,
    edges: graph.edges.length,
    snapUncachedMs,
    snapUncachedPerCallMs: snapUncachedMs / GESTURE_FRAMES,
    snapCachedMs,
    snapCachedPerCallMs: snapCachedMs / GESTURE_FRAMES,
    connectSampleMs,
    connectCalls,
    connectPerCallMs: connectCalls ? connectSampleMs / connectCalls : 0,
    cycleWorstMs,
    cycleWorstPerCallMs: cycleWorstMs / GESTURE_FRAMES,
  }
}

/** 对静态赛事 DSL（平铺 + 中部容器）测吸附 / 连线 / 环检测热点。 */
export function measurePerfHotspots(now: () => number = () => performance.now()): HotspotRow {
  return measureGraphHotspots(basePerfGraph(), now)
}

let cachedBase: WorkflowGraph | undefined

function basePerfGraph(): WorkflowGraph {
  cachedBase ??= parseDsl(PERF_FIXTURE_YAML)
  return cachedBase
}

/**
 * 把 539 节点 fixture 缩放成任意规模：不足取前缀切片，超出按整图平铺。
 * 平铺在原地小步偏移，保持画布的节点密度；相邻铺块用 start→start 边串起来，
 * 让 `wouldCreateCycle` 的 DFS 覆盖全图，而不是只走一个铺块。
 */
export function perfGraphOfSize(size: number): WorkflowGraph {
  const base = basePerfGraph()
  const tiles = Math.max(1, Math.ceil(size / base.nodes.length))
  const nodes: WorkflowNode[] = []
  const edges: WorkflowEdge[] = []
  const nodeIds = new Set<string>()
  const firstId = base.nodes[0]?.id ?? ''

  for (let tile = 0; tile < tiles && nodes.length < size; tile++) {
    const suffix = tile === 0 ? '' : `#${String(tile)}`
    const offsetX = tile * 40
    const offsetY = tile * 24
    const take = Math.min(base.nodes.length, size - nodes.length)
    const tileIds = new Set<string>()
    for (const node of base.nodes.slice(0, take)) {
      const id = `${node.id}${suffix}`
      tileIds.add(id)
      nodeIds.add(id)
      nodes.push({
        ...node,
        id,
        position: { x: node.position.x + offsetX, y: node.position.y + offsetY },
        parentNode: node.parentNode ? `${node.parentNode}${suffix}` : undefined,
      })
    }
    for (const edge of base.edges) {
      const source = `${edge.source}${suffix}`
      const target = `${edge.target}${suffix}`
      if (tileIds.has(source) && tileIds.has(target)) {
        edges.push({ ...edge, id: `${edge.id}${suffix}`, source, target })
      }
    }
    const prevFirst = `${firstId}${tile === 1 ? '' : `#${String(tile - 1)}`}`
    const currFirst = `${firstId}${suffix}`
    if (tile > 0 && nodeIds.has(prevFirst) && tileIds.has(currFirst)) {
      edges.push({
        id: `perf-link${suffix}`,
        type: CUSTOM_EDGE,
        source: prevFirst,
        sourceHandle: 'source',
        target: currFirst,
        targetHandle: 'target',
        data: { sourceType: 'start', targetType: 'start' },
      })
    }
  }
  return { nodes, edges }
}

/** 逐档规模跑热点，给 README 性能表供数。 */
export function measurePerfSizes(
  sizes: readonly number[] = PERF_SIZES,
  now: () => number = () => performance.now(),
): HotspotRow[] {
  return sizes.map((size) => measureGraphHotspots(perfGraphOfSize(size), now))
}

/**
 * 判据对齐 vue-flow：吸附每帧一次；连线校验每次 pointermove 只打最近 handle。
 * 单次代价若接近 16ms 才值得上网格分桶 / 可达性缓存。预算留 CI 抖动余量。
 */
export const HOTSPOT_BUDGET = {
  snapCachedPerCallMs: 2,
  connectPerCallMs: 2,
  cycleWorstPerCallMs: 4,
} as const

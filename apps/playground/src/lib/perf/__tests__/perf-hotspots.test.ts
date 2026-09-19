import { describe, expect, it } from 'vitest'
import { createStartGraph, wouldCreateCycle } from '@mg/worker-flow-core'
import { isContainerType } from '@mg/worker-flow-core/domain/node-rules'
import { parseDsl, parseDslDocument } from '@mg/worker-flow-dsl'
import {
  HOTSPOT_BUDGET,
  PERF_CONTAINER_COUNT,
  PERF_FIXTURE_YAML,
  PERF_NODE_COUNT,
  PERF_SIZES,
  measureGraphHotspots,
  measurePerfHotspots,
  measurePerfSizes,
  perfGraphOfSize,
} from '../index'

describe('静态性能测试 DSL', () => {
  it('agent_match 平铺 yml 含中部容器，节点数固定', () => {
    const doc = parseDslDocument(PERF_FIXTURE_YAML)
    expect(doc.graph.nodes).toHaveLength(PERF_NODE_COUNT)
    expect(doc.graph.nodes.filter((node) => isContainerType(node.data.type))).toHaveLength(
      PERF_CONTAINER_COUNT,
    )
    expect(doc.name).toContain('性能测试')
  })
})

describe('P2 热点实测（决定 4.10 做不做）', () => {
  it('单次吸附与连线校验都远低于一帧，不做网格分桶 / 可达性缓存', () => {
    const row = measurePerfHotspots()
    console.info(
      `\n性能热点\nn=${String(row.nodes)} snapUncached=${row.snapUncachedMs.toFixed(1)}ms snapCached=${row.snapCachedMs.toFixed(1)}ms (${row.snapCachedPerCallMs.toFixed(3)}ms/call) connectAvg=${row.connectPerCallMs.toFixed(3)}ms ×${String(row.connectCalls)} cycleWorst=${row.cycleWorstPerCallMs.toFixed(3)}ms/call\n`,
    )

    expect(row.nodes).toBe(PERF_NODE_COUNT)
    expect(row.snapCachedPerCallMs).toBeLessThan(HOTSPOT_BUDGET.snapCachedPerCallMs)
    expect(row.connectPerCallMs).toBeLessThan(HOTSPOT_BUDGET.connectPerCallMs)
    expect(row.cycleWorstPerCallMs).toBeLessThan(HOTSPOT_BUDGET.cycleWorstPerCallMs)
    expect(row.connectCalls).toBeGreaterThan(0)
  })

  it('空图不测热点', () => {
    expect(measureGraphHotspots({ nodes: [], edges: [] })).toMatchObject({
      nodes: 0,
      snapCachedMs: 0,
      connectCalls: 0,
      cycleWorstMs: 0,
    })
  })

  it('measureGraphHotspots 接受注入的时钟', () => {
    let now = 0
    const row = measureGraphHotspots(createStartGraph('a'), () => {
      now += 5
      return now
    })
    expect(row.snapUncachedMs).toBe(5)
    expect(row.snapCachedMs).toBe(5)
    expect(row.connectSampleMs).toBe(5)
    expect(row.cycleWorstMs).toBe(5)
  })
})

describe('分档规模热点（README 性能表数据源）', () => {
  it('perfGraphOfSize 切片 / 平铺出精确节点数，铺块间环检测能走全图', () => {
    for (const size of PERF_SIZES) {
      const graph = perfGraphOfSize(size)
      expect(graph.nodes).toHaveLength(size)
      const ids = new Set(graph.nodes.map((node) => node.id))
      for (const edge of graph.edges) {
        expect(ids.has(edge.source)).toBe(true)
        expect(ids.has(edge.target)).toBe(true)
      }
    }
    // 单铺块时不加链边，结果与整份 fixture 等价
    expect(perfGraphOfSize(PERF_NODE_COUNT)).toEqual({
      nodes: parseDsl(PERF_FIXTURE_YAML).nodes,
      edges: parseDsl(PERF_FIXTURE_YAML).edges,
    })
    // 多铺块靠 start→start 链边串起来，首个节点能 DFS 到下一铺块
    const tiled = perfGraphOfSize(1000)
    const first = tiled.nodes[0]?.id ?? ''
    expect(wouldCreateCycle(tiled, `${first}#1`, first)).toBe(true)
  })

  it('100/250/500/750/1000 逐档测量并打印 markdown 表', () => {
    const rows = measurePerfSizes()
    const table = [
      '| 节点 | 边 | 吸附未缓存 ms/帧 | 吸附缓存 ms/帧 | 连线校验 ms/次 | 环检测最差 ms/次 |',
      '| --- | --- | --- | --- | --- | --- |',
      ...rows.map(
        (row) =>
          `| ${String(row.nodes)} | ${String(row.edges)} | ${row.snapUncachedPerCallMs.toFixed(2)} | ${row.snapCachedPerCallMs.toFixed(3)} | ${row.connectPerCallMs.toFixed(3)} | ${row.cycleWorstPerCallMs.toFixed(3)} |`,
      ),
    ].join('\n')
    console.info(`\n分档性能热点\n${table}\n`)

    expect(rows.map((row) => row.nodes)).toEqual([...PERF_SIZES])
    for (const row of rows) {
      expect(row.connectCalls).toBeGreaterThan(0)
    }
  })
})

import { describe, expect, it } from 'vitest'
import { createStartGraph } from '@mg/worker-flow-core'
import { isContainerType } from '@mg/worker-flow-core/domain/node-rules'
import { parseDslDocument } from '@mg/worker-flow-dsl'
import {
  HOTSPOT_BUDGET,
  PERF_CONTAINER_COUNT,
  PERF_FIXTURE_YAML,
  PERF_NODE_COUNT,
  measureGraphHotspots,
  measurePerfHotspots,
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

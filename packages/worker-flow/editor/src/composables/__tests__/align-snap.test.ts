import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAlignSnap } from '@mg/worker-flow-editor/composables/useAlignSnap'
import * as snapDomain from '@mg/worker-flow-core/domain/canvas/snap'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import type { SnapSourceNode } from '@mg/worker-flow-core/domain/canvas/snap'
import type { NodePositionChange } from '@vue-flow/core'
import type { MockInstance } from 'vitest'

const flow = vi.hoisted(() => ({
  viewport: { value: { x: 0, y: 0, zoom: 1 } },
  getNodes: { value: [] as SnapSourceNode[] },
}))

vi.mock('@vue-flow/core', () => ({
  useVueFlow: () => flow,
}))

function source(id: string, x: number, y: number): SnapSourceNode {
  return {
    id,
    position: { x, y },
    width: 240,
    height: 90,
    data: { type: BlockEnum.LLM },
  }
}

function dragMove(id: string, x: number, y: number): NodePositionChange {
  return {
    type: 'position',
    id,
    dragging: true,
    from: { x, y },
    position: { x, y },
  }
}

describe('useAlignSnap 合帧与会话缓存', () => {
  let raf: FrameRequestCallback | null
  let otherBoxesSpy: MockInstance<typeof snapDomain.otherBoxes>
  let snapDragSpy: MockInstance<typeof snapDomain.snapDrag>

  beforeEach(() => {
    raf = null
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      raf = cb
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => {
      raf = null
    })
    flow.viewport.value = { x: 0, y: 0, zoom: 1 }
    flow.getNodes.value = [source('a', 80, 100), source('b', 400, 106)]
    otherBoxesSpy = vi.spyOn(snapDomain, 'otherBoxes')
    snapDragSpy = vi.spyOn(snapDomain, 'snapDrag')
  })

  afterEach(() => {
    otherBoxesSpy.mockRestore()
    snapDragSpy.mockRestore()
    vi.unstubAllGlobals()
  })

  function flushFrame() {
    const cb = raf
    raf = null
    cb?.(0)
  }

  it('一次拖拽会话中 otherBoxes 只被调用一次', () => {
    const snap = useAlignSnap()
    snap.begin('b')
    snap.apply([dragMove('b', 400, 106)])
    flushFrame()
    snap.apply([dragMove('b', 400, 108)])
    flushFrame()
    snap.apply([dragMove('b', 401, 104)])
    expect(otherBoxesSpy).toHaveBeenCalledTimes(1)
  })

  it('同一帧连续 5 次 nodes-change 只触发 1 次 snapDrag', () => {
    const snap = useAlignSnap()
    snap.begin('b')
    for (let index = 0; index < 5; index++) {
      snap.apply([dragMove('b', 400, 106 + index)])
    }
    expect(snapDragSpy).toHaveBeenCalledTimes(1)
    const cache = snapDragSpy.mock.calls[0]?.[3]
    expect(Array.isArray(cache?.otherBoxes)).toBe(true)
  })

  it('下一帧重新计算 snapDrag，并按提议位置写入吸附位移', () => {
    const snap = useAlignSnap()
    const first = [dragMove('b', 400, 106)]
    snap.apply(first)
    expect(snapDragSpy).toHaveBeenCalledTimes(1)
    expect(first[0]?.position).toEqual({ x: 400, y: 100 })

    flushFrame()
    const second = [dragMove('b', 400, 107)]
    snap.apply(second)
    expect(snapDragSpy).toHaveBeenCalledTimes(2)
    expect(second[0]?.position).toEqual({ x: 400, y: 100 })
  })
})

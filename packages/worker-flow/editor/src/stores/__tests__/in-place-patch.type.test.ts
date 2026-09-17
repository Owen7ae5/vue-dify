import { describe, expectTypeOf, it } from 'vitest'
import type { InPlaceNodePatch } from '@mg/worker-flow-editor/stores/workflow/index'

/**
 * 就地 mutation 的字段白名单。`position` 必须进不来，否则会与 vue-flow 内部
 * 坐标状态打架。门禁是 `pnpm typecheck`：下面的 `@ts-expect-error` 若变成合法，
 * 会报 Unused directive。
 */
describe('InPlaceNodePatch', () => {
  it('允许 width / height / style / data / expandParent', () => {
    const patch: InPlaceNodePatch = {
      width: 240,
      height: 90,
      style: { width: '240px' },
      expandParent: false,
    }
    expectTypeOf(patch.width).toEqualTypeOf<number | undefined>()
  })

  it('拒绝 position', () => {
    // @ts-expect-error 就地写入不得包含 position
    const patch: InPlaceNodePatch = { position: { x: 0, y: 0 } }
    expectTypeOf(patch).not.toBeNever()
  })
})

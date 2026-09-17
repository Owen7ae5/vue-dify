import { describe, expect, it } from 'vitest'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { shellFor, NODE_SHELLS } from '@mg/worker-flow-nodes/ui/shells/index'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

describe('壳组件按 kind 映射', () => {
  it('五种 kind 映射到五个不同的壳，note 壳与同步壳不是同一个组件', () => {
    expect(shellFor(BlockEnum.LLM)).toBe(NODE_SHELLS.base.component)
    expect(shellFor(BlockEnum.Iteration)).toBe(NODE_SHELLS.container.component)
    expect(shellFor(BlockEnum.LoopStart)).toBe(NODE_SHELLS.anchor.component)
    expect(shellFor(BlockEnum.Note)).toBe(NODE_SHELLS.note.component)
    expect(shellFor(BlockEnum.Unknown)).toBe(NODE_SHELLS.unknown.component)
    expect(NODE_SHELLS.note.component).not.toBe(NODE_SHELLS.base.component)
    expect(NODE_SHELLS.unknown.component).not.toBe(NODE_SHELLS.base.component)
  })

  it('未注册的类型回落到 unknown 壳', () => {
    expect(shellFor('not-a-real-block' as BlockEnum)).toBe(NODE_SHELLS.unknown.component)
    expect(shellFor(BlockEnum.Unknown)).toBe(NODE_SHELLS.unknown.component)
    expect(shellFor(BlockEnum.TriggerWebhook)).toBe(NODE_SHELLS.base.component)
  })

  it('壳上的标记与注册表的 kind 判定一致', () => {
    expect(nodeRegistry.kindOf(BlockEnum.Iteration)).toBe('container')
    expect(NODE_SHELLS.container.container).toBe(true)
    expect(nodeRegistry.kindOf(BlockEnum.LoopStart)).toBe('anchor')
    expect(NODE_SHELLS.anchor.anchor).toBe(true)
    expect(nodeRegistry.kindOf(BlockEnum.Note)).toBe('note')
    expect(NODE_SHELLS.note.note).toBe(true)
    expect(nodeRegistry.kindOf(BlockEnum.Unknown)).toBe('unknown')
    expect(NODE_SHELLS.unknown.unknown).toBe(true)
    expect(NODE_SHELLS.base.container).toBeUndefined()
  })
})

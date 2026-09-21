import { describe, expect, it } from 'vitest'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

describe('节点 formSchema', () => {
  it('有自定义 Panel 的节点不挂 formSchema；schema-only 必有 schema', () => {
    const withPanel = nodeRegistry.list().filter((def) => def.panel)
    expect(withPanel).toHaveLength(21)
    for (const def of withPanel) {
      expect(def.formSchema, `${def.type} 不应再挂 formSchema 兜底`).toBeUndefined()
    }

    const schemaOnly = nodeRegistry.list().filter((def) => !def.panel && def.formSchema)
    expect(schemaOnly.map((d) => d.type).sort()).toEqual(
      [
        BlockEnum.Answer,
        BlockEnum.DataSourceEmpty,
        BlockEnum.DocExtractor,
        BlockEnum.TemplateTransform,
        BlockEnum.TriggerPlugin,
        BlockEnum.TriggerSchedule,
        BlockEnum.TriggerWebhook,
      ].sort(),
    )
  })

  it('自定义 panel 节点数量符合预期', () => {
    const withPanel = nodeRegistry.list().filter((def) => def.panel)
    // 28 减去 Answer/3 triggers/3 schema-only = 21（Start 已有专属 Panel.vue）
    expect(withPanel).toHaveLength(21)
  })

  it('定义带 identity serialize / deserialize / migrate，以及 create', () => {
    const start = nodeRegistry.get(BlockEnum.Start)
    const patch = { title: '开始' }
    expect(start?.serialize).toEqual(expect.any(Function))
    expect(start?.deserialize).toEqual(expect.any(Function))
    expect(start?.migrate).toEqual(expect.any(Function))
    expect(start?.create).toEqual(expect.any(Function))
    expect(start?.serialize?.(patch as never)).toEqual(patch)
    expect(start?.deserialize?.(patch as never)).toEqual(patch)
    expect(start?.migrate?.(patch as never, '1')).toEqual(patch)
    expect(start?.create?.({ x: 8, y: 16 }, 'start-1')).toMatchObject({
      id: 'start-1',
      type: BlockEnum.Start,
      position: { x: 8, y: 16 },
    })
  })
})

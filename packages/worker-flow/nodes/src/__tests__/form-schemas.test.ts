import { describe, expect, it } from 'vitest'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

describe('节点 formSchema', () => {
  it('有配置面板的节点：panelLoader XOR schema-only，且必有 schema', () => {
    const configurable = nodeRegistry.list().filter((def) => def.panel ?? def.formSchema)
    expect(configurable.length).toBeGreaterThan(0)
    for (const def of configurable) {
      expect(def.formSchema, `${def.type} 缺少 formSchema`).toBeTruthy()
    }
    // 纯 schema 节点（无自定义 Panel）
    const schemaOnly = configurable.filter((def) => !def.panel && def.formSchema)
    expect(schemaOnly.map((d) => d.type).sort()).toEqual(
      [
        BlockEnum.Answer,
        BlockEnum.DataSourceEmpty,
        BlockEnum.DocExtractor,
        BlockEnum.Start,
        BlockEnum.TemplateTransform,
        BlockEnum.TriggerPlugin,
        BlockEnum.TriggerSchedule,
        BlockEnum.TriggerWebhook,
      ].sort(),
    )
  })

  it('自定义 panel 节点数量符合预期', () => {
    const withPanel = nodeRegistry.list().filter((def) => def.panel)
    // 28 减去 Answer/Start/3 triggers/3 schema-only = 20
    expect(withPanel).toHaveLength(20)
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

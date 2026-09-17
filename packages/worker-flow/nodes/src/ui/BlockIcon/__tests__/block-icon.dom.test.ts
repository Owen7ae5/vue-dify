import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { nodeRegistry } from '@mg/worker-flow-nodes'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import BlockIcon from '../index.vue'

/**
 * 这是 components 测试项目的第一个用例，同时承担验证 happy-dom 环境
 * 与 @vue/test-utils 挂载链路可用的职责。
 */
describe('BlockIcon', () => {
  it('renders the registered color and icon for a known block', () => {
    const color = nodeRegistry.colorOf(BlockEnum.LLM)
    expect(color).toBeDefined()

    const wrapper = mount(BlockIcon, { props: { type: BlockEnum.LLM } })

    expect(wrapper.attributes('style')).toContain(color)
    expect(wrapper.find('svg').html()).toContain('<path')
  })

  it('falls back to a neutral circle when the block has no registered icon', () => {
    const wrapper = mount(BlockIcon, { props: { type: 'not-a-real-block' as BlockEnum } })

    expect(wrapper.find('svg').html()).toContain('<circle')
  })

  it('applies the size modifier class', () => {
    const wrapper = mount(BlockIcon, { props: { type: BlockEnum.LLM, size: 'sm' } })

    expect(wrapper.classes()).toContain('block-icon--sm')
  })
})

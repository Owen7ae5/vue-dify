import { beforeEach } from 'vitest'
import { bindNodeRules } from '@mg/worker-flow-core/domain/node-rules'
import { createStubNodeRules, fixtureAlpha, fixtureOmega } from './fixtures/node-rules.stub'

/**
 * core 测试默认绑定 stub 规则，不直接依赖 @mg/worker-flow-nodes。
 * 需要真实 32 节点定义的测试显式调用 withProductionNodeRules()（由外层 setup 提供）。
 */
const stubRules = createStubNodeRules([fixtureAlpha, fixtureOmega])

bindNodeRules(stubRules)

beforeEach(() => {
  bindNodeRules(stubRules)
})

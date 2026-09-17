import { beforeEach } from 'vitest'
import { bindNodeRules } from '@mg/worker-flow-core/domain/node-rules'
import { createNodeRegistry } from '@mg/worker-flow-nodes/core/registry/index'
import { createNodeRulesAdapter } from '@mg/worker-flow-nodes/core/registry/index'
import { loadDefinitions } from '@mg/worker-flow-nodes/core/load-definitions'

/**
 * 全局补充：每个用例前绑定生产节点规则。
 * 该 setup 跑在 core/src/test/setup-logic.ts 之后，因此默认测试看到的是 32 个真实节点。
 * 需要纯 stub 隔离的用例可以在自己的 it 里 bindNodeRules(createStubNodeRules(...))。
 */
const production = createNodeRegistry(loadDefinitions())

beforeEach(() => {
  bindNodeRules(createNodeRulesAdapter(production))
})

import type { StubNodeDefinition } from '@mg/worker-flow-core/test/fixtures/node-rules.stub'
import { createNodeRegistry } from '@mg/worker-flow-nodes/core/registry/index'
import type { AnyNodeDefinition } from '@mg/worker-flow-nodes/core/registry/index'

export function fixtureRegistry(defs: readonly StubNodeDefinition[]) {
  return createNodeRegistry(defs as unknown as readonly AnyNodeDefinition[])
}

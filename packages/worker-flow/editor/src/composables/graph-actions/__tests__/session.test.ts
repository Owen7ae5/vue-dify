import { describe, expect, it } from 'vitest'
import { containerChildIds } from '@mg/worker-flow-editor/composables/graph-actions/session'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import {
  createStubNodeRules,
  stubNode,
} from '@mg/worker-flow-core/test/fixtures/node-rules.stub'

describe('containerChildIds', () => {
  it('uses explicit rules instead of global binding', () => {
    const rules = createStubNodeRules([
      stubNode({
        type: BlockEnum.Answer,
        order: 1,
        kind: 'container',
        meta: {
          title: 'Answer',
          description: '',
          color: '#333',
          group: 'output',
        },
      }),
    ])

    const result = containerChildIds(BlockEnum.Answer, rules)
    expect(result.startId).toBeTruthy()
  })
})

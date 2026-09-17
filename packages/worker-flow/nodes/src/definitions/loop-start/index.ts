import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.LoopStart,
  order: 210,
  kind: 'anchor',
  meta: { title: '循环起点', description: '', color: '#6172f3', group: 'container' },
  rules: { protected: true, noIncoming: true },
  defaults: () => ({ title: '' }),
  outputVars: () => [{ variable: 'index', type: VarType.number }],
})

import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

/** 容器内部的锚点，由 Iteration 自动创建，不进 palette、不可被连入 */
export default defineNode({
  type: BlockEnum.IterationStart,
  order: 200,
  kind: 'anchor',
  meta: { title: '迭代起点', description: '', color: '#06aed4', group: 'container' },
  rules: { protected: true, noIncoming: true },
  defaults: () => ({ title: '' }),
  outputVars: () => [
    { variable: 'item', type: VarType.any },
    { variable: 'index', type: VarType.number },
  ],
})

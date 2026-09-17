import { requireSelector } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, ErrorHandleMode, VarType } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.Iteration,
  order: 150,
  kind: 'container',
  meta: {
    title: '迭代',
    description: '对数组逐项执行',
    color: '#06aed4',
    group: 'container',
    hint: '对数组逐项执行内部节点',
    icon: 'Repeat',
  },
  rules: { inPalette: true, nextable: true },
  defaults: () => ({
    iterator_selector: [],
    iterator_input_type: VarType.any,
    output_selector: [],
    output_type: VarType.arrayAny,
    is_parallel: false,
    parallel_nums: 1,
    error_handle_mode: ErrorHandleMode.terminated,
    flatten_output: false,
  }),
  outputVars: (data) => [{ variable: 'output', type: data.output_type ?? VarType.arrayAny }],
  validate: (data) =>
    requireSelector(data.iterator_selector, 'iterator_selector', '请设置迭代变量'),
  panel: () => import('./Panel.vue'),
})

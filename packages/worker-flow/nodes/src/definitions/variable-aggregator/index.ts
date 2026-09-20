import { requireNonEmpty } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.VariableAggregator,
  order: 140,
  kind: 'base',
  meta: {
    title: '变量聚合',
    description: '聚合多个分支变量',
    color: '#2e90fa',
    group: 'transform',
    icon: 'Combine',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    output_type: VarType.string,
    variables: [],
    advanced_settings: { group_enabled: false, groups: [] },
  }),
  outputVars: (data) => [{ variable: 'output', type: data.output_type ?? VarType.any }],
  preview: (data) => ({
    kind: 'text',
    text: data.variables?.length ? `${data.variables.length} 个变量` : '选择要聚合的变量',
  }),
  validate: (data) => requireNonEmpty(data.variables, 'variables', '请选择要聚合的变量'),
  panel: () => import('./Panel.vue'),
})

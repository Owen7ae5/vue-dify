import { requireSelector } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.ListFilter,
  order: 120,
  kind: 'base',
  meta: {
    title: '列表操作',
    description: '过滤、排序或截取列表',
    color: '#06aed4',
    group: 'transform',
    icon: 'ListFilter',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    variable: [],
    var_type: VarType.arrayObject,
    item_var_type: VarType.object,
    filter_by: { enabled: false, conditions: [] },
    order_by: { enabled: false, key: '', value: 'asc' as const },
    limit: { enabled: true, size: 10 },
  }),
  outputVars: () => [
    { variable: 'result', type: VarType.arrayAny },
    { variable: 'first_record', type: VarType.object },
    { variable: 'last_record', type: VarType.object },
  ],
  preview: (data) => ({
    kind: 'text',
    text: data.limit?.enabled && data.limit.size ? `截取 ${data.limit.size} 项` : '设置列表操作',
  }),
  validate: (data) => requireSelector(data.variable, 'variable', '请选择列表变量'),
  panel: () => import('./Panel.vue'),
})

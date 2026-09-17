import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { datasourceEmptyFormSchema } from '@mg/worker-flow-nodes/core/form-schemas'

export default defineNode({
  type: BlockEnum.DataSourceEmpty,
  order: 25,
  kind: 'base',
  meta: {
    title: '数据源',
    description: '待配置具体云盘或外部接入源',
    color: '#17b26a',
    group: 'knowledge',
    icon: 'Database',
  },
  rules: { isEntry: true, noIncoming: true },
  defaults: () => ({}),
  preview: () => ({ kind: 'text', text: '选择数据源' }),
  formSchema: datasourceEmptyFormSchema,
})

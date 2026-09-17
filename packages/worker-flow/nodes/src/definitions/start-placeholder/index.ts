import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, InputVarType, VarType } from '@mg/worker-flow-core/types/workflow'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.StartPlaceholder,
  order: 1,
  kind: 'base',
  meta: {
    title: '开始',
    description: '点击以配置工作流的启动表单',
    color: '#296dff',
    group: 'output',
    icon: 'House',
  },
  rules: { isStart: true, isSingleton: true, noIncoming: true },
  defaults: () => ({
    variables: [
      {
        variable: 'query',
        label: 'Query',
        type: InputVarType.paragraph,
        required: true,
      } satisfies InputVar,
    ],
  }),
  outputVars: (data) =>
    (data.variables ?? []).map((item) => ({ variable: item.variable, type: VarType.string })),
  preview: () => ({ kind: 'text', text: '配置启动表单' }),
  panel: () => import('./Panel.vue'),
})

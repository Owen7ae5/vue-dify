import { requireNonEmpty } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.End,
  order: 190,
  kind: 'base',
  meta: {
    title: '结束',
    description: '定义工作流输出',
    color: '#f79009',
    group: 'default',
    icon: 'Square',
  },
  rules: {
    inPalette: true,
    nextable: true,
    isEnd: true,
    noOutgoing: true,
    workflowOnly: true,
  },
  defaults: () => ({ outputs: [] }),
  preview: (data) => ({
    kind: 'chips',
    items: (data.outputs ?? []).map((item) => item.variable),
    empty: '设置输出变量',
  }),
  validate: (data) => requireNonEmpty(data.outputs, 'outputs', '请设置输出变量'),
  body: () => import('./Body.vue'),
  panel: () => import('./Panel.vue'),
})

import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { chatModel, requireSelector, requireText } from '@mg/worker-flow-nodes/core/shared'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.QuestionClassifier,
  order: 90,
  kind: 'base',
  meta: {
    title: '问题分类',
    description: '把问题分到不同类别',
    color: '#17b26a',
    group: 'question-understand',
    icon: 'ListTree',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    query_variable_selector: [],
    instruction: '',
    classes: [
      { id: 'class_1', name: '类别 1' },
      { id: 'class_2', name: '类别 2' },
    ],
    model: chatModel(),
    vision: { enabled: false },
  }),
  outputVars: () => [{ variable: 'class_name', type: VarType.string }],
  sourceHandles: (data) => (data.classes ?? []).map((item) => ({ id: item.id, label: item.name })),
  validate: (data) => [
    ...requireText(data.model?.name, 'model', '请选择模型'),
    ...requireSelector(data.query_variable_selector, 'query_variable_selector', '请选择查询变量'),
  ],
  panel: () => import('./Panel.vue'),
})

import {
  mapSchemaType,
  chatModel,
  requireText,
  requireSelector,
} from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.ParameterExtractor,
  order: 100,
  kind: 'base',
  meta: {
    title: '参数提取',
    description: '从文本提取结构化参数',
    color: '#2e90fa',
    group: 'transform',
    icon: 'ScanText',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    query: [],
    instruction: '',
    reasoning_mode: 'function_call' as const,
    parameters: [{ name: 'name', type: 'string' as const, description: '', required: true }],
    model: chatModel(),
  }),
  outputVars: (data) => [
    ...(data.parameters ?? []).map((item) => ({
      variable: item.name,
      type: mapSchemaType(item.type),
    })),
    { variable: '__is_success', type: VarType.number },
    { variable: '__reason', type: VarType.string },
  ],
  preview: (data) => ({
    kind: 'text',
    text: data.parameters?.length ? `${data.parameters.length} 个参数` : '设置提取参数',
  }),
  validate: (data) => [
    ...requireText(data.model?.name, 'model', '请选择模型'),
    ...requireSelector(data.query, 'query', '请选择查询变量'),
  ],
  panel: () => import('./Panel.vue'),
})

import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { TOOL_OUTPUT, chatModel, requireText } from '@mg/worker-flow-nodes/core/shared'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.Agent,
  order: 30,
  kind: 'base',
  meta: {
    title: 'Agent',
    description: '按策略调用模型和工具',
    color: '#6172f3',
    group: 'default',
    icon: 'Bot',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    agent_strategy_name: 'function_calling',
    agent_strategy_provider_name: '',
    agent_parameters: {
      model: chatModel(),
      instruction: '',
      max_iteration: 5,
      tools: [],
    },
    output_schema: { type: 'object', properties: { text: { type: 'string' } } },
  }),
  outputVars: () => [
    ...TOOL_OUTPUT,
    { variable: 'thought', type: VarType.string },
    { variable: 'tool_calls', type: VarType.arrayObject },
  ],
  preview: (data) => ({ kind: 'text', text: data.agent_strategy_name || '设置 Agent' }),
  validate: (data) => requireText(data.agent_parameters?.model?.name, 'model', '请选择模型'),
  panel: () => import('./Panel.vue'),
})

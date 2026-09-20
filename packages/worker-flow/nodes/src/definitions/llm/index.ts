import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { chatModel, requireText } from '@mg/worker-flow-nodes/core/shared'
import { BlockEnum, PromptRole, VarType } from '@mg/worker-flow-core/types/workflow'
import type { Var } from '@mg/worker-flow-core/types/workflow'

const LLM_OUTPUT: Var[] = [
  { variable: 'text', type: VarType.string },
  { variable: 'reasoning_content', type: VarType.string },
  { variable: 'usage', type: VarType.object },
]

export default defineNode({
  type: BlockEnum.LLM,
  order: 10,
  kind: 'base',
  meta: {
    title: 'LLM',
    description: '调用大语言模型',
    color: '#6172f3',
    group: 'default',
    icon: 'Sparkles',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    model: chatModel(),
    prompt_template: [{ role: PromptRole.system, text: '' }],
    context: { enabled: false, variable_selector: [] },
    vision: { enabled: false },
    memory: { window: { enabled: false, size: 10 }, query_prompt_template: '' },
    structured_output_enabled: false,
    reasoning_format: 'separated' as const,
  }),
  outputVars: () => LLM_OUTPUT,
  preview: (data) => {
    const template = data.prompt_template
    const text = Array.isArray(template) ? (template[0]?.text ?? '') : (template?.text ?? '')
    return { kind: 'text', text: text || '设置提示词' }
  },
  validate: (data) => requireText(data.model?.name, 'model', '请选择模型'),
  panel: () => import('./Panel.vue'),
})

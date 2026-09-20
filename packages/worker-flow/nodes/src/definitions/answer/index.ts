import { requireText } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import { answerFormSchema } from '@mg/worker-flow-nodes/core/form-schemas'

export default defineNode({
  type: BlockEnum.Answer,
  order: 180,
  kind: 'base',
  meta: {
    title: '直接回复',
    description: '向对话回复一条消息',
    color: '#f79009',
    group: 'default',
    icon: 'MessageSquare',
  },
  rules: { inPalette: true, nextable: true, chatOnly: true, isEnd: true },
  defaults: () => ({ answer: '', variables: [] }),
  outputVars: () => [{ variable: 'answer', type: VarType.string }],
  preview: (data) => ({ kind: 'text', text: data.answer || '设置回复内容' }),
  validate: (data) => requireText(data.answer, 'answer', '请填写回复内容'),
  formSchema: answerFormSchema,
})

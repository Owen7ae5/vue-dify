import { requireText } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import { templateTransformFormSchema } from '@mg/worker-flow-nodes/core/form-schemas'

export default defineNode({
  type: BlockEnum.TemplateTransform,
  order: 80,
  kind: 'base',
  meta: {
    title: '模板转换',
    description: '用模板拼接文本',
    color: '#2e90fa',
    group: 'transform',
    icon: 'FileText',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({ template: '{{ arg1 }}', variables: [] }),
  outputVars: () => [{ variable: 'output', type: VarType.string }],
  preview: (data) => ({ kind: 'text', text: data.template || '设置模板' }),
  validate: (data) => requireText(data.template, 'template', '请填写模板'),
  formSchema: templateTransformFormSchema,
})

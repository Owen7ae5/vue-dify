import { requireSelector } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import { documentExtractorFormSchema } from '@mg/worker-flow-nodes/core/form-schemas'

export default defineNode({
  type: BlockEnum.DocExtractor,
  order: 110,
  kind: 'base',
  meta: {
    title: '文档提取',
    description: '从文件提取文本',
    color: '#f79009',
    group: 'transform',
    icon: 'FileInput',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({ variable_selector: [], is_array_file: false }),
  outputVars: () => [{ variable: 'text', type: VarType.string }],
  preview: () => ({ kind: 'text', text: '提取文件文本' }),
  validate: (data) =>
    requireSelector(data.variable_selector, 'variable_selector', '请选择文件变量'),
  formSchema: documentExtractorFormSchema,
})

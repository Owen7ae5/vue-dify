import { mapSchemaType, requireText } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

const DEFAULT_OUTPUTS = { result: { type: 'string' } }

export default defineNode({
  type: BlockEnum.Code,
  order: 60,
  kind: 'base',
  meta: {
    title: '代码执行',
    description: '执行 Python / JavaScript',
    color: '#2e90fa',
    group: 'transform',
    icon: 'Code',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    code_language: 'python3' as const,
    code: 'def main(arg1: str) -> dict:\n    return {\n        "result": arg1,\n    }\n',
    variables: [],
    outputs: DEFAULT_OUTPUTS,
  }),
  outputVars: (data) =>
    Object.entries(data.outputs ?? DEFAULT_OUTPUTS).map(([variable, schema]) => ({
      variable,
      type: mapSchemaType(schema.type),
    })),
  preview: (data) => ({ kind: 'text', text: data.code_language ?? 'python3' }),
  validate: (data) => requireText(data.code, 'code', '请填写代码'),
  body: () => import('./Body.vue'),
  panel: () => import('./Panel.vue'),
})

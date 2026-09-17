import { requireNonEmpty } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, InputVarType, VarType } from '@mg/worker-flow-core/types/workflow'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.HumanInput,
  order: 170,
  kind: 'base',
  meta: {
    title: '人工输入',
    description: '暂停并等待用户填写',
    color: '#f79009',
    group: 'output',
    icon: 'Keyboard',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    inputs: [
      {
        variable: 'user_input',
        label: '用户输入',
        type: InputVarType.paragraph,
        required: true,
      } satisfies InputVar,
    ],
    form_content: '',
    user_actions: [
      { id: 'action_approve', title: '确认', button_type: 'primary' },
      { id: 'action_reject', title: '驳回', button_type: 'ghost' },
    ],
    delivery_methods: [{ id: 'dm_webapp', type: 'webapp', enabled: true }],
    timeout: 24,
    timeout_unit: 'hour' as const,
  }),
  outputVars: () => [
    { variable: 'action', type: VarType.string },
    { variable: 'form_data', type: VarType.object },
  ],
  preview: (data) => ({
    kind: 'text',
    text: data.inputs?.length ? `${data.inputs.length} 个表单项` : '设置表单',
  }),
  validate: (data) => requireNonEmpty(data.inputs, 'inputs', '请设置表单项'),
  panel: () => import('./Panel.vue'),
})

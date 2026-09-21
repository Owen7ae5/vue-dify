import { requireText } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import { triggerPluginFormSchema } from '@mg/worker-flow-nodes/core/form-schemas'

export default defineNode({
  type: BlockEnum.TriggerPlugin,
  order: 4,
  kind: 'base',
  meta: {
    title: '插件触发',
    description: '订阅插件事件',
    color: '#296dff',
    group: 'start',
    icon: 'Plug',
  },
  rules: { inPalette: true, isEntry: true, noIncoming: true },
  defaults: () => ({
    provider_id: '',
    provider_type: 'builtin',
    provider_name: '',
    event_name: '',
    event_label: '',
    plugin_unique_identifier: '',
    event_parameters: {},
    event_configurations: {},
    output_schema: {},
  }),
  outputVars: () => [{ variable: 'payload', type: VarType.object }],
  preview: (data) => ({ kind: 'text', text: data.event_name || '设置事件' }),
  validate: (data) => requireText(data.event_name, 'event_name', '请填写事件名'),
  formSchema: triggerPluginFormSchema,
})

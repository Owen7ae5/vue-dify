import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { TOOL_OUTPUT, requireText } from '@mg/worker-flow-nodes/core/shared'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.Tool,
  order: 40,
  kind: 'base',
  meta: {
    title: '工具',
    description: '调用外部或内置工具',
    color: '#875bf7',
    group: 'default',
    icon: 'Wrench',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    provider_id: '',
    provider_type: 'builtin',
    provider_name: '',
    tool_name: '',
    tool_label: '',
    plugin_unique_identifier: '',
    tool_parameters: {},
    tool_configurations: {},
  }),
  outputVars: () => TOOL_OUTPUT,
  preview: (data) => ({ kind: 'text', text: data.tool_name || '选择工具' }),
  validate: (data) => requireText(data.tool_name, 'tool_name', '请选择工具'),
  panel: () => import('./Panel.vue'),
})

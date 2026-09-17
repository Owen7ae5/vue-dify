import { requireText } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.DataSource,
  order: 24,
  kind: 'base',
  meta: {
    title: '数据源',
    description: '从外部源拉取文件或内容',
    color: '#17b26a',
    group: 'knowledge',
    icon: 'Database',
  },
  rules: { inPalette: true, isEntry: true, noIncoming: true },
  defaults: () => ({
    provider_type: '',
    provider_name: '',
    datasource_name: '',
    datasource_label: '',
    plugin_id: '',
    fileExtensions: [],
    datasource_parameters: {},
  }),
  outputVars: () => [
    { variable: 'files', type: VarType.arrayFile },
    { variable: 'metadata', type: VarType.object },
  ],
  preview: (data) => ({ kind: 'text', text: data.datasource_name || '设置数据源' }),
  validate: (data) => requireText(data.datasource_name, 'datasource_name', '请填写数据源标识'),
  panel: () => import('./Panel.vue'),
})

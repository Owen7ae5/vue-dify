import { requireText } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import type { Var } from '@mg/worker-flow-core/types/workflow'

const HTTP_OUTPUT: Var[] = [
  { variable: 'body', type: VarType.string },
  { variable: 'status_code', type: VarType.number },
  { variable: 'headers', type: VarType.object },
]

export default defineNode({
  type: BlockEnum.HttpRequest,
  order: 70,
  kind: 'base',
  meta: {
    title: 'HTTP 请求',
    description: '发送 HTTP 请求',
    color: '#875bf7',
    group: 'utilities',
    icon: 'Globe',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    method: 'get' as const,
    url: '',
    headers: '',
    params: '',
    body: { type: 'none' as const, data: '' },
    authorization: { type: 'none', config: {} },
    timeout: { max_connect_timeout: 10, max_read_timeout: 60, max_write_timeout: 30 },
    ssl_verify: true,
  }),
  outputVars: () => [...HTTP_OUTPUT, { variable: 'files', type: VarType.arrayFile }],
  preview: (data) => ({
    kind: 'text',
    text: `${(data.method ?? 'GET').toUpperCase()} ${data.url || '设置 URL'}`,
  }),
  validate: (data) => requireText(data.url, 'url', '请填写请求地址'),
  panel: () => import('./Panel.vue'),
})

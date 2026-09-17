import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import { triggerWebhookFormSchema } from '@mg/worker-flow-nodes/core/form-schemas'

export default defineNode({
  type: BlockEnum.TriggerWebhook,
  order: 3,
  kind: 'base',
  meta: {
    title: 'Webhook 触发',
    description: '接收外部 HTTP 回调',
    color: '#296dff',
    group: 'trigger',
    icon: 'Webhook',
  },
  rules: { inPalette: true, isEntry: true, noIncoming: true },
  defaults: () => ({
    webhook_url: '',
    method: 'POST',
    content_type: 'application/json',
    async_mode: false,
    status_code: 200,
    response_body: '{"status":"success"}',
    headers: [],
    params: [],
    body: [],
  }),
  outputVars: () => [
    { variable: 'headers', type: VarType.object },
    { variable: 'body', type: VarType.object },
  ],
  preview: (data) => ({ kind: 'text', text: data.method || 'Webhook' }),
  formSchema: triggerWebhookFormSchema,
})

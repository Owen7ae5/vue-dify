import type { FormSchema } from '@mg/worker-flow-core/domain/form-schema'

export const answerFormSchema: FormSchema = {
  type: 'answer',
  title: '回复内容',
  description: 'Chatflow 用这个节点向用户发送一条消息，后面仍可继续连其他节点。',
  fields: [
    {
      name: 'answer',
      label: '',
      type: 'textarea',
      placeholder: '输入回复，可引用上游变量名',
      variables: true,
      rows: 8,
    },
  ],
}

export const documentExtractorFormSchema: FormSchema = {
  type: 'document-extractor',
  title: '文件变量',
  description: '选择包含文件的上游变量，节点会输出提取后的 text。',
  fields: [{ name: 'variable_selector', label: '文档变量', type: 'variable' }],
}

export const templateTransformFormSchema: FormSchema = {
  type: 'template-transform',
  fields: [{ name: 'template', label: '模板', type: 'textarea', variables: true }],
}

export const triggerScheduleFormSchema: FormSchema = {
  type: 'trigger-schedule',
  fields: [
    {
      name: 'mode',
      label: '模式',
      type: 'select',
      options: [
        { label: 'Cron', value: 'cron' },
        { label: '可视化', value: 'visual' },
      ],
    },
    { name: 'cron_expression', label: 'Cron', type: 'text', placeholder: '30 8 * * 1-5' },
    { name: 'timezone', label: '时区', type: 'text' },
  ],
}

export const triggerWebhookFormSchema: FormSchema = {
  type: 'trigger-webhook',
  fields: [
    { name: 'webhook_url', label: 'Webhook URL', type: 'text', placeholder: '由运行时生成' },
    {
      name: 'method',
      label: '方法',
      type: 'select',
      options: [
        { label: 'POST', value: 'POST' },
        { label: 'GET', value: 'GET' },
        { label: 'PUT', value: 'PUT' },
        { label: 'DELETE', value: 'DELETE' },
      ],
    },
    { name: 'content_type', label: 'Content-Type', type: 'text' },
    { name: 'response_body', label: '响应体', type: 'textarea', rows: 3 },
  ],
}

export const triggerPluginFormSchema: FormSchema = {
  type: 'trigger-plugin',
  fields: [
    {
      name: 'plugin_unique_identifier',
      label: '插件标识',
      type: 'text',
      placeholder: 'langgenius/slack:0.0.1',
    },
    { name: 'event_name', label: '事件名', type: 'text' },
    { name: 'provider_id', label: 'Provider', type: 'text' },
  ],
}

export const datasourceEmptyFormSchema: FormSchema = {
  type: 'datasource-empty',
  fields: [{ name: 'provider_type', label: 'Provider', type: 'text' }],
}

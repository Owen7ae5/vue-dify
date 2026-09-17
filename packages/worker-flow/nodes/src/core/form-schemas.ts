import type { FormSchema } from '@mg/worker-flow-core/domain/form-schema'

export const endFormSchema: FormSchema = {
  type: 'end',
  fields: [{ name: 'outputs', label: '输出', type: 'variable' }],
}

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

export const toolFormSchema: FormSchema = {
  type: 'tool',
  fields: [
    { name: 'tool_name', label: '工具名', type: 'text' },
    { name: 'tool_parameters', label: '参数', type: 'json' },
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

export const startFormSchema: FormSchema = {
  type: 'start',
  fields: [{ name: 'variables', label: '开始变量', type: 'input-vars' }],
}

export const humanInputFormSchema: FormSchema = {
  type: 'human-input',
  fields: [{ name: 'inputs', label: '输入变量', type: 'input-vars' }],
}

export const codeFormSchema: FormSchema = {
  type: 'code',
  fields: [
    { name: 'code', label: '代码', type: 'code' },
    {
      name: 'code_language',
      label: '语言',
      type: 'select',
      options: [{ label: 'Python3', value: 'python3' }],
    },
  ],
}

export const llmFormSchema: FormSchema = {
  type: 'llm',
  fields: [
    { name: 'provider', label: 'Provider', type: 'text', placeholder: 'openai / azure_openai' },
    { name: 'model_name', label: '模型名', type: 'text', placeholder: 'gpt-4o-mini' },
  ],
}

export const httpFormSchema: FormSchema = {
  type: 'http-request',
  fields: [
    {
      name: 'method',
      label: '方法',
      type: 'select',
      options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((value) => ({ label: value, value })),
    },
    { name: 'url', label: 'URL', type: 'text' },
    { name: 'body', label: 'Body', type: 'json' },
  ],
}

export const ifElseFormSchema: FormSchema = {
  type: 'if-else',
  fields: [{ name: 'cases', label: '条件', type: 'json' }],
}

export const iterationFormSchema: FormSchema = {
  type: 'iteration',
  fields: [{ name: 'iterator_selector', label: '迭代变量', type: 'variable' }],
}

export const loopFormSchema: FormSchema = {
  type: 'loop',
  fields: [
    { name: 'loop_count', label: '循环次数', type: 'number' },
    { name: 'break_conditions', label: '退出条件', type: 'json' },
  ],
}

export const knowledgeFormSchema: FormSchema = {
  type: 'knowledge-retrieval',
  fields: [
    { name: 'query_variable_selector', label: '查询变量', type: 'variable' },
    { name: 'dataset_ids', label: '知识库', type: 'text' },
  ],
}

export const assignerFormSchema: FormSchema = {
  type: 'assigner',
  fields: [{ name: 'items', label: '赋值', type: 'json' }],
}

export const aggregatorFormSchema: FormSchema = {
  type: 'variable-aggregator',
  fields: [{ name: 'variables', label: '聚合变量', type: 'json' }],
}

export const listOperatorFormSchema: FormSchema = {
  type: 'list-operator',
  fields: [{ name: 'variable', label: '列表变量', type: 'variable' }],
}

export const parameterExtractorFormSchema: FormSchema = {
  type: 'parameter-extractor',
  fields: [
    { name: 'query', label: '查询', type: 'variable' },
    { name: 'parameters', label: '参数', type: 'json' },
  ],
}

export const classifierFormSchema: FormSchema = {
  type: 'question-classifier',
  fields: [
    { name: 'query_variable_selector', label: '查询变量', type: 'variable' },
    { name: 'classes', label: '分类', type: 'json' },
  ],
}

export const agentFormSchema: FormSchema = {
  type: 'agent',
  fields: [
    { name: 'agent_strategy_name', label: '策略', type: 'text' },
    { name: 'query', label: '查询', type: 'variable' },
  ],
}

export const startPlaceholderFormSchema: FormSchema = {
  type: 'start-placeholder',
  fields: [{ name: 'variables', label: '开始变量', type: 'input-vars' }],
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

export const knowledgeIndexFormSchema: FormSchema = {
  type: 'knowledge-index',
  fields: [{ name: 'index_chunk_variable_selector', label: '待索引变量', type: 'variable' }],
}

export const datasourceFormSchema: FormSchema = {
  type: 'datasource',
  fields: [{ name: 'datasource_name', label: '数据源', type: 'text' }],
}

export const datasourceEmptyFormSchema: FormSchema = {
  type: 'datasource-empty',
  fields: [{ name: 'provider_type', label: 'Provider', type: 'text' }],
}

export const agentV2FormSchema: FormSchema = {
  type: 'agent-v2',
  fields: [{ name: 'agent_task', label: '任务', type: 'textarea' }],
}

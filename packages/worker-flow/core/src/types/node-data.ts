import type {
  AgentBinding,
  AgentParameters,
  AssignerItem,
  BlockEnum,
  ClassifierClass,
  CodeOutputSchema,
  DeclaredOutput,
  DefaultValueItem,
  ErrorHandleMode,
  ErrorHandleType,
  ExtractorParameter,
  HumanDeliveryMethod,
  HumanUserAction,
  IfElseCase,
  InputVar,
  LoopVariable,
  ModelConfig,
  NodeRunningStatus,
  NoteTheme,
  PromptItem,
  RetryConfig,
  ToolParameterValue,
  ValueSelector,
  Variable,
  VarType,
} from '@mg/worker-flow-core/types/workflow'

export type NodeBase = {
  title: string
  desc: string
  type: BlockEnum
  selected?: boolean
  _runningStatus?: NodeRunningStatus
  isInIteration?: boolean
  isInLoop?: boolean
  iteration_id?: string
  loop_id?: string
  error_strategy?: ErrorHandleType
  retry_config?: RetryConfig
  default_value?: DefaultValueItem[]
  credential_id?: string
  provider_id?: string
  subscription_id?: string
}

type Typed<T extends BlockEnum, Fields> = NodeBase & { type: T } & Fields

export type StartFields = {
  variables?: InputVar[]
}

export type EndFields = {
  outputs?: Variable[]
}

export type LlmFields = {
  model?: ModelConfig
  model_selector?: ValueSelector
  prompt_template?: PromptItem[] | PromptItem
  context?: { enabled: boolean; variable_selector: ValueSelector }
  vision?: { enabled: boolean; configs?: Record<string, unknown> }
  memory?: {
    window?: { enabled: boolean; size: number }
    role_prefix?: { user?: string; assistant?: string }
    query_prompt_template?: string
  }
  structured_output_enabled?: boolean
  structured_output?: Record<string, unknown>
  reasoning_format?: 'tagged' | 'separated'
}

export type KnowledgeFields = {
  query_variable_selector?: ValueSelector
  dataset_ids?: string[]
  retrieval_mode?: 'single' | 'multiple'
  multiple_retrieval_config?: {
    top_k?: number
    score_threshold?: number
    reranking_enable?: boolean
    reranking_model?: { provider?: string; model?: string }
    weights?: Record<string, unknown>
  }
  metadata_filtering_mode?: 'disabled' | 'automatic' | 'manual'
  metadata_filtering_conditions?: {
    logical_operator?: 'and' | 'or'
    conditions?: Array<{
      id?: string
      name?: string
      comparison_operator?: string
      value?: unknown
    }>
  }
}

export type AgentFields = {
  agent_strategy_name?: string
  agent_strategy_provider_name?: string
  agent_parameters?: AgentParameters
  output_schema?: Record<string, unknown>
}

export type AgentV2Fields = {
  agent_node_kind?: 'dify_agent'
  version?: '2'
  agent_binding?: AgentBinding
  agent_task?: string
  agent_declared_outputs?: DeclaredOutput[]
}

export type ToolFields = {
  provider_id?: string
  provider_type?: string
  provider_name?: string
  tool_name?: string
  tool_label?: string
  plugin_unique_identifier?: string
  tool_parameters?: Record<string, ToolParameterValue>
  tool_configurations?: Record<string, unknown>
}

export type IfElseFields = {
  cases?: IfElseCase[]
}

export type CodeFields = {
  code?: string
  code_language?: 'python3' | 'javascript'
  variables?: Variable[]
  outputs?: CodeOutputSchema
}

export type HttpFields = {
  method?: string
  url?: string
  headers?: string
  params?: string
  body?: { type: string; data: string }
  authorization?: {
    type?: string
    config?: Record<string, unknown>
  }
  timeout?: {
    max_connect_timeout?: number
    max_read_timeout?: number
    max_write_timeout?: number
  }
  ssl_verify?: boolean
}

export type TemplateFields = {
  template?: string
  variables?: Variable[]
}

export type ClassifierFields = {
  query_variable_selector?: ValueSelector
  instruction?: string
  classes?: ClassifierClass[]
  model?: ModelConfig
  vision?: { enabled: boolean }
}

export type ExtractorFields = {
  query?: ValueSelector
  instruction?: string
  parameters?: ExtractorParameter[]
  model?: ModelConfig
  reasoning_mode?: 'prompt' | 'function_call'
}

export type DocExtractorFields = {
  variable_selector?: ValueSelector
  is_array_file?: boolean
}

export type ListOperatorFields = {
  variable?: ValueSelector
  var_type?: VarType
  item_var_type?: VarType
  filter_by?: {
    enabled?: boolean
    conditions?: Array<{
      key?: string
      comparison_operator?: string
      value?: string | number
    }>
  }
  order_by?: {
    enabled?: boolean
    key?: string
    value?: 'asc' | 'desc'
  }
  limit?: {
    enabled?: boolean
    size?: number
  }
}

export type AssignerFields = {
  version?: '2'
  items?: AssignerItem[]
}

export type AggregatorFields = {
  output_type?: VarType
  variables?: ValueSelector[]
  advanced_settings?: {
    group_enabled?: boolean
    groups?: unknown[]
  }
}

export type IterationFields = {
  iterator_selector?: ValueSelector
  iterator_input_type?: VarType
  output_selector?: ValueSelector
  output_type?: VarType
  start_node_id?: string
  is_parallel?: boolean
  parallel_nums?: number
  error_handle_mode?: ErrorHandleMode
  flatten_output?: boolean
}

export type LoopFields = {
  start_node_id?: string
  loop_count?: number
  break_conditions?: IfElseCase['conditions']
  logical_operator?: 'and' | 'or'
  loop_variables?: LoopVariable[]
  error_handle_mode?: ErrorHandleMode
}

export type AnswerFields = {
  answer?: string
  variables?: Variable[]
}

export type HumanInputFields = {
  inputs?: InputVar[]
  form_content?: string
  user_actions?: HumanUserAction[]
  delivery_methods?: HumanDeliveryMethod[]
  timeout?: number
  timeout_unit?: 'minute' | 'hour' | 'day'
}

export type NoteFields = {
  text?: string
  theme?: NoteTheme
  author?: string
  showAuthor?: boolean
  note_font_size?: 'sm' | 'md' | 'lg'
}

export type KnowledgeIndexFields = {
  index_chunk_variable_selector?: ValueSelector
  chunk_structure?: 'text_model' | 'hierarchical_model' | 'qa_model'
  indexing_technique?: 'economy' | 'high_quality'
  embedding_model?: string
  embedding_model_provider?: string
  keyword_number?: number
  retrieval_model?: Record<string, unknown>
}

export type DataSourceFields = {
  provider_type?: string
  provider_name?: string
  datasource_name?: string
  datasource_label?: string
  plugin_id?: string
  fileExtensions?: string[]
  datasource_parameters?: Record<string, ToolParameterValue>
}

export type TriggerScheduleFields = {
  mode?: 'visual' | 'cron'
  cron_expression?: string
  timezone?: string
}

export type TriggerWebhookFields = {
  webhook_url?: string
  method?: string
  content_type?: string
  async_mode?: boolean
  status_code?: number
  response_body?: string
  headers?: Array<{ name?: string; required?: boolean }>
  params?: Array<{ name?: string; type?: string; required?: boolean }>
  body?: Array<{ name?: string; type?: string; required?: boolean }>
}

export type TriggerPluginFields = {
  provider_id?: string
  provider_type?: string
  provider_name?: string
  event_name?: string
  event_label?: string
  plugin_unique_identifier?: string
  event_parameters?: Record<string, unknown>
  event_configurations?: Record<string, unknown>
  output_schema?: Record<string, unknown>
}

/** 未注册节点在画布上的本地形态。`_raw` 是导入时的原始 `data`，导出时原样写回。 */
export type UnknownFields = {
  _unknownType: string
  _raw: Record<string, unknown>
}

export type NodeByType = {
  [BlockEnum.Start]: Typed<typeof BlockEnum.Start, StartFields>
  [BlockEnum.StartPlaceholder]: Typed<typeof BlockEnum.StartPlaceholder, StartFields>
  [BlockEnum.HumanInput]: Typed<typeof BlockEnum.HumanInput, HumanInputFields>
  [BlockEnum.End]: Typed<typeof BlockEnum.End, EndFields>
  [BlockEnum.LLM]: Typed<typeof BlockEnum.LLM, LlmFields>
  [BlockEnum.KnowledgeRetrieval]: Typed<typeof BlockEnum.KnowledgeRetrieval, KnowledgeFields>
  [BlockEnum.Agent]: Typed<typeof BlockEnum.Agent, AgentFields>
  [BlockEnum.AgentV2]: Typed<typeof BlockEnum.AgentV2, AgentV2Fields>
  [BlockEnum.Tool]: Typed<typeof BlockEnum.Tool, ToolFields>
  [BlockEnum.IfElse]: Typed<typeof BlockEnum.IfElse, IfElseFields>
  [BlockEnum.Code]: Typed<typeof BlockEnum.Code, CodeFields>
  [BlockEnum.HttpRequest]: Typed<typeof BlockEnum.HttpRequest, HttpFields>
  [BlockEnum.TemplateTransform]: Typed<typeof BlockEnum.TemplateTransform, TemplateFields>
  [BlockEnum.QuestionClassifier]: Typed<typeof BlockEnum.QuestionClassifier, ClassifierFields>
  [BlockEnum.ParameterExtractor]: Typed<typeof BlockEnum.ParameterExtractor, ExtractorFields>
  [BlockEnum.DocExtractor]: Typed<typeof BlockEnum.DocExtractor, DocExtractorFields>
  [BlockEnum.ListFilter]: Typed<typeof BlockEnum.ListFilter, ListOperatorFields>
  [BlockEnum.Assigner]: Typed<typeof BlockEnum.Assigner, AssignerFields>
  [BlockEnum.VariableAggregator]: Typed<typeof BlockEnum.VariableAggregator, AggregatorFields>
  [BlockEnum.VariableAssigner]: Typed<typeof BlockEnum.VariableAssigner, AggregatorFields>
  [BlockEnum.Iteration]: Typed<typeof BlockEnum.Iteration, IterationFields>
  [BlockEnum.Loop]: Typed<typeof BlockEnum.Loop, LoopFields>
  [BlockEnum.Answer]: Typed<typeof BlockEnum.Answer, AnswerFields>
  [BlockEnum.Note]: Typed<typeof BlockEnum.Note, NoteFields>
  [BlockEnum.IterationStart]: Typed<typeof BlockEnum.IterationStart, object>
  [BlockEnum.LoopStart]: Typed<typeof BlockEnum.LoopStart, object>
  [BlockEnum.LoopEnd]: Typed<typeof BlockEnum.LoopEnd, object>
  [BlockEnum.DataSource]: Typed<typeof BlockEnum.DataSource, DataSourceFields>
  [BlockEnum.DataSourceEmpty]: Typed<typeof BlockEnum.DataSourceEmpty, object>
  [BlockEnum.KnowledgeBase]: Typed<typeof BlockEnum.KnowledgeBase, KnowledgeIndexFields>
  [BlockEnum.TriggerSchedule]: Typed<typeof BlockEnum.TriggerSchedule, TriggerScheduleFields>
  [BlockEnum.TriggerWebhook]: Typed<typeof BlockEnum.TriggerWebhook, TriggerWebhookFields>
  [BlockEnum.TriggerPlugin]: Typed<typeof BlockEnum.TriggerPlugin, TriggerPluginFields>
  [BlockEnum.Unknown]: Typed<typeof BlockEnum.Unknown, UnknownFields>
}

export type CommonNodeType = NodeByType[keyof NodeByType]

/**
 * 各节点 patch 的判别联合。domain 层只有运行时才知道 type，可接收任一节点的字段；
 * 不能把两个节点的专属字段拼进同一个对象。
 */
export type AnyNodePatch = { [K in BlockEnum]: NodeDataPatch<K> }[BlockEnum]

/**
 * 针对具体节点类型的精确补丁。跨层 API 的默认选择。
 *
 * 注意 `NodeDataPatch<BlockEnum>`（即 K 未被收窄时）会塌缩为「所有节点的公共字段」，
 * 因为 `keyof (A | B)` 取的是键的交集。这不是缺陷而是设防：想提交节点专属字段，
 * 就必须先把 K 收窄到具体类型。
 */
export type NodeDataPatch<K extends BlockEnum> = Partial<Omit<NodeByType[K], 'type'>>

/**
 * K 类型节点上所有「纯数组」字段的键。
 *
 * 刻意不含 `LlmFields.prompt_template`（类型是 `PromptItem[] | PromptItem`，含非数组成员），
 * 因为它不是一个能安全做增删改的列表字段，LlmPanel 也没有用 `list()` 操作它。
 */
export type ListFieldKey<K extends BlockEnum> = {
  [F in keyof NodeByType[K]]-?: F extends 'default_value'
    ? never
    : NonNullable<NodeByType[K][F]> extends readonly unknown[]
      ? F
      : never
}[keyof NodeByType[K]]

export type ListItemOf<K extends BlockEnum, F extends ListFieldKey<K>> =
  NonNullable<NodeByType[K][F]> extends ReadonlyArray<infer I> ? I : never

export function isNodeType<K extends BlockEnum>(
  data: CommonNodeType | null | undefined,
  type: K,
): data is NodeByType[K] {
  return data?.type === type
}

export function nodeListLength(data: CommonNodeType, key: 'variables' | 'outputs' | 'inputs') {
  if (key === 'variables' && 'variables' in data && Array.isArray(data.variables)) {
    return data.variables.length
  }
  if (key === 'outputs' && 'outputs' in data && Array.isArray(data.outputs)) {
    return data.outputs.length
  }
  if (key === 'inputs' && 'inputs' in data && Array.isArray(data.inputs)) {
    return data.inputs.length
  }
  return 0
}

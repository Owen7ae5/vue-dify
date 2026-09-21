import type {
  AnyNodePatch,
  CommonNodeType,
  ListFieldKey,
  ListItemOf,
  NodeBase,
  NodeByType,
  NodeDataPatch,
} from './node-data'

export type XYPosition = { x: number; y: number }

export type Viewport = {
  x: number
  y: number
  zoom: number
}

export const BlockEnum = {
  Start: 'start',
  StartPlaceholder: 'start-placeholder',
  End: 'end',
  Answer: 'answer',
  LLM: 'llm',
  KnowledgeRetrieval: 'knowledge-retrieval',
  QuestionClassifier: 'question-classifier',
  IfElse: 'if-else',
  Code: 'code',
  TemplateTransform: 'template-transform',
  HttpRequest: 'http-request',
  /** Dify 历史别名，导入时映射为 `variable-aggregator` */
  VariableAssigner: 'variable-assigner',
  VariableAggregator: 'variable-aggregator',
  Tool: 'tool',
  ParameterExtractor: 'parameter-extractor',
  Iteration: 'iteration',
  DocExtractor: 'document-extractor',
  ListFilter: 'list-operator',
  IterationStart: 'iteration-start',
  Assigner: 'assigner',
  Agent: 'agent',
  AgentV2: 'agent-v2',
  Loop: 'loop',
  LoopStart: 'loop-start',
  LoopEnd: 'loop-end',
  HumanInput: 'human-input',
  Note: 'note',
  DataSource: 'datasource',
  DataSourceEmpty: 'datasource-empty',
  KnowledgeBase: 'knowledge-index',
  TriggerSchedule: 'trigger-schedule',
  TriggerWebhook: 'trigger-webhook',
  TriggerPlugin: 'trigger-plugin',
  /**
   * 本地扩展，不是 Dify DSL 合法取值。
   * 解析未注册类型时降级到此；序列化必须写回 `_unknownType`，不能把 `"unknown"` 写进 DSL。
   */
  Unknown: 'unknown',
} as const

export type BlockEnum = (typeof BlockEnum)[keyof typeof BlockEnum]

export const ControlMode = {
  Pointer: 'pointer',
  Hand: 'hand',
} as const

export type ControlMode = (typeof ControlMode)[keyof typeof ControlMode]

/** 编辑器交互模式（与文档 AppMode / 指针 ControlMode 无关）。 */
export const EditorMode = {
  Edit: 'edit',
  Preview: 'preview',
} as const

export type EditorMode = (typeof EditorMode)[keyof typeof EditorMode]

export const AppMode = {
  Workflow: 'workflow',
  AdvancedChat: 'advanced-chat',
} as const

export type AppMode = (typeof AppMode)[keyof typeof AppMode]

/**
 * Palette 分组，对齐 Dify 的 `BlockClassification`：`default` 对应其 `'-'`
 *（默认组，不渲染组头），后四个是具名分类。Dify 用 tab 拆出「开始 / 数据源」，
 * 本实现是单层分组列表，入口节点归 `start` / `sources` 两个组。
 */
export type BlockGroup =
  'start' | 'sources' | 'default' | 'question-understand' | 'logic' | 'transform' | 'utilities'

export const BLOCK_GROUP_TITLE: Record<BlockGroup, string> = {
  default: '',
  start: '开始',
  sources: '数据源',
  'question-understand': '问题理解',
  logic: '逻辑',
  transform: '转换',
  utilities: '工具',
}

export const BLOCK_GROUP_ORDER: BlockGroup[] = [
  'default',
  'start',
  'sources',
  'question-understand',
  'logic',
  'transform',
  'utilities',
]

export const NodeRunningStatus = {
  NotStart: 'not-start',
  Waiting: 'waiting',
  Listening: 'listening',
  Running: 'running',
  Succeeded: 'succeeded',
  Failed: 'failed',
  Exception: 'exception',
  Retry: 'retry',
  Stopped: 'stopped',
  Paused: 'paused',
} as const

export type NodeRunningStatus = (typeof NodeRunningStatus)[keyof typeof NodeRunningStatus]

export const ErrorHandleType = {
  none: 'none',
  continueOnError: 'continue-on-error',
  retry: 'retry',
  defaultValue: 'default-value',
} as const

export type ErrorHandleType = (typeof ErrorHandleType)[keyof typeof ErrorHandleType]

export const ErrorHandleMode = {
  terminated: 'terminated',
  continueOnError: 'continue-on-error',
  removeAbnormalOutput: 'remove-abnormal-output',
} as const

export type ErrorHandleMode = (typeof ErrorHandleMode)[keyof typeof ErrorHandleMode]

export const InputVarType = {
  textInput: 'text-input',
  paragraph: 'paragraph',
  select: 'select',
  number: 'number',
  url: 'url',
  files: 'files',
  singleFile: 'file',
  multiFiles: 'file-list',
  json: 'json',
  jsonObject: 'json_object',
  contexts: 'contexts',
  iterator: 'iterator',
  loop: 'loop',
  checkbox: 'checkbox',
} as const

export type InputVarType = (typeof InputVarType)[keyof typeof InputVarType]

export const VarType = {
  string: 'string',
  number: 'number',
  integer: 'integer',
  secret: 'secret',
  boolean: 'boolean',
  object: 'object',
  file: 'file',
  array: 'array',
  arrayString: 'array[string]',
  arrayNumber: 'array[number]',
  arrayObject: 'array[object]',
  arrayBoolean: 'array[boolean]',
  arrayFile: 'array[file]',
  arrayAny: 'array[any]',
  any: 'any',
} as const

export type VarType = (typeof VarType)[keyof typeof VarType]

export const WriteMode = {
  overwrite: 'over-write',
  clear: 'clear',
  append: 'append',
  extend: 'extend',
  set: 'set',
  increment: '+=',
  decrement: '-=',
  multiply: '*=',
  divide: '/=',
  removeFirst: 'remove-first',
  removeLast: 'remove-last',
} as const

export type WriteMode = (typeof WriteMode)[keyof typeof WriteMode]

export const ComparisonOperator = {
  contains: 'contains',
  notContains: 'not contains',
  startWith: 'start with',
  endWith: 'end with',
  is: 'is',
  isNot: 'is not',
  empty: 'empty',
  notEmpty: 'not empty',
  equal: '=',
  notEqual: '≠',
  largerThan: '>',
  lessThan: '<',
  largerThanOrEqual: '≥',
  lessThanOrEqual: '≤',
  isNull: 'is null',
  isNotNull: 'is not null',
  in: 'in',
  notIn: 'not in',
  allOf: 'all of',
  exists: 'exists',
  notExists: 'not exists',
  before: 'before',
  after: 'after',
} as const

export type ComparisonOperator = (typeof ComparisonOperator)[keyof typeof ComparisonOperator]

export const NoteTheme = {
  blue: 'blue',
  cyan: 'cyan',
  green: 'green',
  yellow: 'yellow',
  pink: 'pink',
  violet: 'violet',
} as const

export type NoteTheme = (typeof NoteTheme)[keyof typeof NoteTheme]

export const PromptRole = {
  system: 'system',
  user: 'user',
  assistant: 'assistant',
} as const

export type PromptRole = (typeof PromptRole)[keyof typeof PromptRole]

export type ValueSelector = string[]

export type InputVar = {
  type: InputVarType
  label: string
  variable: string
  required: boolean
  max_length?: number
  default?: string | number | boolean
  options?: string[]
  hint?: string
  placeholder?: string
  unit?: string
  json_schema?: string
}

export type Variable = {
  variable: string
  value_selector: ValueSelector
  value_type?: VarType
}

export type PromptItem = {
  role?: PromptRole
  text: string
}

export type ModelConfig = {
  provider: string
  name: string
  mode: string
  completion_params?: Record<string, unknown>
}

export type Var = {
  variable: string
  type: VarType
}

export type IfElseCondition = {
  id: string
  variable_selector: ValueSelector
  comparison_operator: string
  value: string | number | boolean
  varType?: VarType
}

export type IfElseCase = {
  case_id: string
  logical_operator: 'and' | 'or'
  conditions: IfElseCondition[]
}

export type ClassifierClass = {
  id: string
  name: string
}

export type CodeOutputSchema = Record<string, { type: string; children?: null }>

export type AssignerItem = {
  variable_selector: ValueSelector
  input_type?: 'variable' | 'constant'
  operation: WriteMode
  value?: string | number | ValueSelector
}

export type WorkflowVariable = {
  id: string
  name: string
  value: string
  value_type: VarType | 'llm'
  description?: string
}

export type LoopVariable = {
  id: string
  label: string
  var_type: VarType
  value_type: 'constant' | 'variable'
  value?: unknown
}

export type AgentParameters = {
  model?: ModelConfig
  instruction?: string
  max_iteration?: number
  tools?: Array<{
    provider_id?: string
    provider_type?: string
    tool_name?: string
    tool_label?: string
  }>
}

export type AgentBinding = {
  binding_type: 'roster_agent' | 'inline_agent'
  agent_id?: string
  current_snapshot_id?: string
}

export type DeclaredOutput = {
  name: string
  type: string
  description?: string
}

export type HumanDeliveryMethod = {
  id: string
  type: string
  enabled?: boolean
  config?: Record<string, unknown>
}

export type HumanUserAction = {
  id: string
  title: string
  button_type?: string
}

export type RetryConfig = {
  max_retries: number
  retry_interval: number
}

export type DefaultValueItem = {
  key: string
  value: unknown
}

export type WorkflowFeatures = Record<string, unknown>

export type WorkflowDependency = {
  plugin_unique_identifier?: string
  type?: string
  version?: string
  config?: Record<string, unknown>
}

export type ExtractorParameter = {
  name: string
  type: string
  description: string
  required: boolean
}

export type ToolParameterValue = {
  type: 'mixed' | 'variable' | 'constant'
  value: string | number | ValueSelector
}

export type {
  AnyNodePatch,
  CommonNodeType,
  ListFieldKey,
  ListItemOf,
  NodeBase,
  NodeByType,
  NodeDataPatch,
}

export type CommonEdgeType = {
  sourceType: BlockEnum
  targetType: BlockEnum
  isInIteration?: boolean
  isInLoop?: boolean
  _hovering?: boolean
}

/**
 * 画布节点。`selected` / `dragging` / `style` / 抬层后的 `zIndex` 是呈现态：
 * `persistLayers` 剥离、`presentGraph` / `markSelected` / `setGraph` 再投影回去。
 * 不要拆成两个类型——历史快照和 live 共用这一份。
 */
export type WorkflowNode = {
  id: string
  type: 'custom'
  position: XYPosition
  selected?: boolean
  width?: number
  height?: number
  parentNode?: string
  extent?: 'parent' | { range: 'parent'; padding: [number, number, number, number] }
  expandParent?: boolean
  /** Persistent top-level order. Later = higher. Children and notes omit this. */
  stack?: number
  zIndex?: number
  /**
   * 呈现态钉子。vue-flow `getNodesInside` 对 `dragging` 开逃逸口，容器拖拽时
   * 用来钉住离屏子孙。`persistLayers` / `cloneGraph` / DSL 不带这个字段。
   */
  dragging?: boolean
  style?: Record<string, string>
  data: CommonNodeType
}

export type WorkflowEdge = {
  id: string
  type: 'custom'
  source: string
  target: string
  sourceHandle?: string
  targetHandle?: string
  selected?: boolean
  zIndex?: number
  data: CommonEdgeType
}

export type WorkflowGraph = {
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  viewport?: Viewport
}

declare const persistentGraphBrand: unique symbol
declare const presentedGraphBrand: unique symbol

/** Graph after persistLayers: stack is source of truth, zIndex has no lift. */
export type PersistentGraph = WorkflowGraph & {
  readonly [persistentGraphBrand]: 'persistent'
}

/** Graph after presentGraph: canvas zIndex may include Layer lift. */
export type PresentedGraph = WorkflowGraph & {
  readonly [presentedGraphBrand]: 'presented'
}

export type WorkflowDocument = {
  graph: PersistentGraph
  name: string
  mode: AppMode
  description?: string
  icon?: string
  icon_type?: string
  icon_background?: string
  use_icon_as_answer_icon?: boolean
  environmentVariables: WorkflowVariable[]
  conversationVariables: WorkflowVariable[]
  features: WorkflowFeatures
  dependencies: WorkflowDependency[]
}

/**
 * 解析入口看到的 DSL：内容来自用户导入的任意 YAML，任何字段都可能缺失或类型不符。
 *
 * 必须与 DifyAppDsl（序列化的**输出**契约）分开定义。早先 parse.ts 直接把输入断言成
 * DifyAppDsl，等于向类型系统宣称「这份不可信数据一定结构完整」，结果所有校验分支都被
 * 静态判定为多余，lint 反过来推着人去删掉它们——而它们正是解析畸形 DSL 时唯一的防线。
 */
export type RawDifyAppDsl = {
  app?: {
    name?: unknown
    mode?: unknown
  }
  workflow?: {
    version?: unknown
    graph?: {
      nodes?: unknown
      edges?: unknown
      viewport?: unknown
    }
    features?: unknown
    environment_variables?: unknown
    conversation_variables?: unknown
  }
  dependencies?: unknown
}

export type DifyAppDsl = {
  version?: string
  kind?: string
  app: {
    name: string
    mode: AppMode
    description?: string
    icon?: string
    icon_type?: string
    icon_background?: string
    use_icon_as_answer_icon?: boolean
  }
  workflow: {
    version?: string
    graph: {
      nodes: Array<Record<string, unknown>>
      edges: Array<Record<string, unknown>>
      viewport?: Viewport
    }
    features: WorkflowFeatures
    environment_variables?: unknown[]
    conversation_variables?: unknown[]
  }
  dependencies?: WorkflowDependency[]
}

export type NodeOutPutVar = {
  nodeId: string
  title: string
  vars: Var[]
  isStartNode?: boolean
  /** 上游节点类型，画布变量标签画节点图标用；sys/env 等虚拟组没有。 */
  nodeType?: BlockEnum
}

export type XY = XYPosition

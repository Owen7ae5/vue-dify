# # Dify 工作流（Workflow）全量节点类型与 DSL 规范全景手册（标准修复版）

> **基准版本**：Dify v1.17.0 及主干分支最新实现  
> **DSL 协议版本**：`0.7.0` (`CURRENT_APP_DSL_VERSION`)  
> **画布视图库**：ReactFlow / `@xyflow/react`  
> **底层调度引擎**：`Graphon 0.7.0` (基于 DAG 的有向无环图并行执行引擎)  
> **排版规范**：遵循 CommonMark / GitHub Flavored Markdown (GFM) 标准规范，全量 32 种节点均独立配备零缩进、语法高亮且可复制的生产级 DSL YAML 代码块。

---

## 目录

- [一、Dify 工作流核心架构与应用模式](#一dify-工作流核心架构与应用模式)
- [二、全量通用类型定义（Common Enums & Types）](#二全量通用类型定义common-enums-types)
  - [1. 节点基础与错误重试通用属性 (CommonNodeType)](#1-节点基础与错误重试通用属性-commonnodetype)
  - [2. 输入变量类型全枚举 (InputVarType)](#2-输入变量类型全枚举-inputvartype)
  - [3. 数据流变量类型全枚举 (VarType)](#3-数据流变量类型全枚举-vartype)
  - [4. 比较运算符全枚举 (ComparisonOperator)](#4-比较运算符全枚举-comparisonoperator)
  - [5. 变量写入模式全枚举 (WriteMode)](#5-变量写入模式全枚举-writemode)
  - [6. 运行状态全枚举 (RunningStatus)](#6-运行状态全枚举-runningstatus)
- [三、全量工作流节点详细规格与配套 DSL（32 种节点全景）](#三全量工作流节点详细规格与配套-dsl32-种节点全景)
  - [1. Start (开始 / 用户输入)](#1-start-开始-用户输入)
  - [2. StartPlaceholder (开始占位节点)](#2-startplaceholder-开始占位节点)
  - [3. End (结束节点)](#3-end-结束节点)
  - [4. Answer (直接流式回复)](#4-answer-直接流式回复)
  - [5. LLM (大语言模型)](#5-llm-大语言模型)
  - [6. Agent (智能体 v1)](#6-agent-智能体-v1)
  - [7. AgentV2 (多智能体 Roster 智能体 v2)](#7-agentv2-多智能体-roster-智能体-v2)
  - [8. KnowledgeRetrieval (知识库检索与召回)](#8-knowledgeretrieval-知识库检索与召回)
  - [9. KnowledgeBase / KnowledgeIndex (知识库动态索引)](#9-knowledgebase-knowledgeindex-知识库动态索引)
  - [10. DataSource (外部数据源)](#10-datasource-外部数据源)
  - [11. DataSourceEmpty (空数据源占位节点)](#11-datasourceempty-空数据源占位节点)
  - [12. IfElse (条件分支路由)](#12-ifelse-条件分支路由)
  - [13. QuestionClassifier (问题意图分类器)](#13-questionclassifier-问题意图分类器)
  - [14. Iteration (迭代处理容器)](#14-iteration-迭代处理容器)
  - [15. IterationStart (迭代起点虚拟锚点)](#15-iterationstart-迭代起点虚拟锚点)
  - [16. Loop (循环控制容器)](#16-loop-循环控制容器)
  - [17. LoopStart (循环起点虚拟锚点)](#17-loopstart-循环起点虚拟锚点)
  - [18. LoopEnd (退出循环动作)](#18-loopend-退出循环动作)
  - [19. Code (沙箱代码执行)](#19-code-沙箱代码执行)
  - [20. TemplateTransform (Jinja2 模板转换)](#20-templatetransform-jinja2-模板转换)
  - [21. VariableAggregator / VariableAssigner (变量聚合器)](#21-variableaggregator-variableassigner-变量聚合器)
  - [22. Assigner (变量赋值写入器)](#22-assigner-变量赋值写入器)
  - [23. ParameterExtractor (结构化参数提取器)](#23-parameterextractor-结构化参数提取器)
  - [24. DocExtractor (文档解析提取器)](#24-docextractor-文档解析提取器)
  - [25. ListFilter (列表筛选操作器)](#25-listfilter-列表筛选操作器)
  - [26. HttpRequest (HTTP 客户端请求)](#26-httprequest-http-客户端请求)
  - [27. Tool (工具生态与 MCP)](#27-tool-工具生态与-mcp)
  - [28. HumanInput (人机协同与审批暂停)](#28-humaninput-人机协同与审批暂停)
  - [29. TriggerSchedule (定时调度触发器)](#29-triggerschedule-定时调度触发器)
  - [30. TriggerWebhook (外部 Webhook 触发器)](#30-triggerwebhook-外部-webhook-触发器)
  - [31. TriggerPlugin (插件订阅事件触发器)](#31-triggerplugin-插件订阅事件触发器)
  - [32. Note / CustomNote (画布便签注释卡片)](#32-note-customnote-画布便签注释卡片)
- [四、Dify DSL 核心数据规范与 Schema 详解](#四dify-dsl-核心数据规范与-schema-详解)
  - [1. DSL 顶层框架与应用模式元数据](#1-dsl-顶层框架与应用模式元数据)
  - [2. Graph 画布拓扑规范 (Nodes, Edges, Viewport)](#2-graph-画布拓扑规范-nodes-edges-viewport)
  - [3. 容器节点与父子嵌套布局规范 (parentId, extent)](#3-容器节点与父子嵌套布局规范-parentid-extent)
  - [4. Features 高级功能特性字典](#4-features-高级功能特性字典)
  - [5. 变量寻址与解析语法 (Variable Selector & Interpolation)](#5-变量寻址与解析语法-variable-selector-interpolation)
  - [6. 全局环境变量与会话持久变量规范](#6-全局环境变量与会话持久变量规范)
- [五、生产级端到端完整 DSL YAML 范例](#五生产级端到端完整-dsl-yaml-范例)

---

## 一、Dify 工作流核心架构与应用模式

Dify 的工作流支持两种截然不同的顶层应用模式：

| 维度             | Workflow (普通工作流)                                             | Advanced-Chat (Chatflow 对话工作流)                  |
| :--------------- | :---------------------------------------------------------------- | :--------------------------------------------------- |
| **`app.mode`**   | `workflow`                                                        | `advanced-chat`                                      |
| **执行语义**     | 单次任务流水线（有明确的输入表单与最终返回值）                    | 多轮持续对话机器人（维护会话状态与记忆）             |
| **必需终点**     | 必须由 `End` 节点输出最终对象                                     | 支持多个 `Answer` 节点在不同分支中流式打字输出       |
| **会话变量**     | 不支持跨调用持久化                                                | 支持 `conversation_variables` 随 Session 跨轮次读写  |
| **系统预设变量** | `sys.query`, `sys.files`, `sys.user_id`, `sys.workflow_run_id` 等 | 额外具备 `sys.dialogue_count`, `sys.conversation_id` |

## 二、全量通用类型定义（Common Enums & Types）

### 1. 节点基础与错误重试通用属性 (CommonNodeType)

Dify 画布中所有节点的 `node.data` 均继承自 `CommonNodeType`，具备通用基础字段及容错重试配置：

```typescript
export type CommonNodeType = {
  title: string // 节点显示标题
  desc: string // 节点描述文本
  type: BlockEnum // 节点类型枚举
  selected?: boolean // 是否被选中态
  _runningStatus?: NodeRunningStatus // 运行时状态: not-start | waiting | running | succeeded | failed | stopped | paused

  // 容错与重试机制 (Dify v1.10+ 引入)
  error_strategy?: ErrorHandleTypeEnum // 错误策略: none | continue-on-error | retry | default-value
  retry_config?: {
    // 失败重试配置
    max_retries: number // 最大重试次数 (1~5)
    retry_interval: number // 重试间隔毫秒数 (e.g. 1000)
  }
  default_value?: Array<{
    // 节点失败降级时的兜底返回值
    key: string
    value: any
  }>

  // 容器层级关联
  isInIteration?: boolean // 是否处于 Iteration 容器内
  iteration_id?: string // 所属 Iteration 节点 ID
  isInLoop?: boolean // 是否处于 Loop 容器内
  loop_id?: string // 所属 Loop 节点 ID

  // 插件鉴权凭据关联
  credential_id?: string // 绑定的凭据配置 ID
  subscription_id?: string // 插件订阅 ID
  provider_id?: string // 插件/工具提供商 ID
}
```

### 2. 输入变量类型全枚举 (InputVarType)

在 `Start` 节点或参数表单中，支持的 14 种输入类型：

```typescript
export enum InputVarType {
  textInput = 'text-input', // 单行文本输入
  paragraph = 'paragraph', // 多行段落文本
  select = 'select', // 下拉单选项
  number = 'number', // 数值输入
  url = 'url', // URL 链接
  files = 'files', // 多文件通用输入
  singleFile = 'file', // 单个文件对象
  multiFiles = 'file-list', // 严格文件列表
  json = 'json', // 自由 JSON 格式 (对象或数组)
  jsonObject = 'json_object', // 严格 JSON 对象，带 JSON Schema 校验
  contexts = 'contexts', // 知识库上下文
  iterator = 'iterator', // 迭代容器输入
  loop = 'loop', // 循环容器输入
  checkbox = 'checkbox', // 复选框布尔值
}
```

### 3. 数据流变量类型全枚举 (VarType)

在工作流节点间流转的数据类型系统：

```typescript
export enum VarType {
  string = 'string', // 字符串
  number = 'number', // 浮点数值
  integer = 'integer', // 整数
  secret = 'secret', // 敏感密钥 (导出时脱敏)
  boolean = 'boolean', // 布尔型 (true/false)
  object = 'object', // 复杂 JSON 字典对象
  file = 'file', // 单个文件句柄对象
  array = 'array', // 未定型列表
  arrayString = 'array[string]', // 字符串列表
  arrayNumber = 'array[number]', // 数值列表
  arrayObject = 'array[object]', // 对象列表
  arrayBoolean = 'array[boolean]', // 布尔值列表
  arrayFile = 'array[file]', // 文件对象列表
  arrayAny = 'array[any]', // 任意类型列表
  any = 'any', // 任意动态类型
}
```

### 4. 比较运算符全枚举 (ComparisonOperator)

在 `IfElse`、`KnowledgeRetrieval` 元数据过滤、`ListFilter` 中可使用的 22 种条件运算符：

```typescript
export enum ComparisonOperator {
  contains = 'contains', // 包含子串或包含项
  notContains = 'not contains', // 不包含
  startWith = 'start with', // 以指定前缀开头
  endWith = 'end with', // 以指定后缀结尾
  is = 'is', // 完全等同
  isNot = 'is not', // 不等同
  empty = 'empty', // 为空 (空串/空数组/空对象)
  notEmpty = 'not empty', // 不为空
  equal = '=', // 数值或内容相等
  notEqual = '≠', // 不等
  largerThan = '>', // 大于
  lessThan = '<', // 小于
  largerThanOrEqual = '≥', // 大于等于
  lessThanOrEqual = '≤', // 小于等于
  isNull = 'is null', // 为 null
  isNotNull = 'is not null', // 不为 null
  in = 'in', // 存在于集合中
  notIn = 'not in', // 不存在于集合中
  allOf = 'all of', // 包含全集
  exists = 'exists', // 属性键存在
  notExists = 'not exists', // 属性键不存在
  before = 'before', // 早于指定时间
  after = 'after', // 晚于指定时间
}
```

### 5. 变量写入模式全枚举 (WriteMode)

在 `Assigner` 节点中支持的 11 种操作模式：

```typescript
export enum WriteMode {
  overwrite = 'over-write', // 覆盖赋值
  clear = 'clear', // 清空变量
  append = 'append', // 数组追加单个元素
  extend = 'extend', // 数组合并另一个数组
  set = 'set', // 设置特定键值
  increment = '+=', // 数值自增
  decrement = '-=', // 数值自减
  multiply = '*=', // 数值乘法
  divide = '/=', // 数值除法
  removeFirst = 'remove-first', // 移除数组首个元素
  removeLast = 'remove-last', // 移除数组末尾元素
}
```

### 6. 运行状态全枚举 (RunningStatus)

```typescript
export enum NodeRunningStatus {
  NotStart = 'not-start', // 尚未开始
  Waiting = 'waiting', // 等待前序依赖完成
  Listening = 'listening', // 监听挂起 (人机交互节点专用)
  Running = 'running', // 正在执行
  Succeeded = 'succeeded', // 执行成功
  Failed = 'failed', // 执行失败抛错
  Exception = 'exception', // 出现受控捕获的异常
  Retry = 'retry', // 正在重试中
  Stopped = 'stopped', // 被用户主动终止
  Paused = 'paused', // 暂停态
}
```

## 三、全量工作流节点详细规格与配套 DSL（32 种节点全景）

### 1. Start (开始 / 用户输入)

- **节点标识 (`type`)**：`start`
- **功能职责**：工作流的标准入口，接收外部 API 调用传参或前端页面交互表单。
- **数据结构与核心属性**：
  - `variables: InputVar[]`：定义表单输入字段。字段支持配置 `variable`, `label`, `type` (`InputVarType`), `required`, `max_length`, `default`, `options`, `hint`, `placeholder`, `unit`, `json_schema`。
- **输出变量**：与 `variables` 中声明的所有变量键名一一对应。

#### 配套 DSL 示例

```yaml
- id: 'node_start_01'
  type: custom
  position:
    x: 80
    y: 280
  positionAbsolute:
    x: 80
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: start
    title: '开始'
    desc: '用户多类型参数录入'
    variables:
      - variable: user_query
        label: '问题描述'
        type: paragraph
        required: true
        max_length: 2000
        default: '请帮我分析这份财报'
      - variable: doc_file
        label: '附件文档'
        type: file
        required: false
      - variable: priority
        label: '优先级'
        type: select
        required: true
        options: ['高', '中', '低']
        default: '中'
      - variable: max_records
        label: '最大检索条数'
        type: number
        required: false
        default: 10
      - variable: config_meta
        label: '高级配置'
        type: json_object
        required: false
        json_schema: '{"type":"object","properties":{"strict_mode":{"type":"boolean"}}}'
      - variable: is_urgent
        label: '是否加急'
        type: checkbox
        required: false
        default: false
```

### 2. StartPlaceholder (开始占位节点)

- **节点标识 (`type`)**：`start-placeholder`
- **功能职责**：画布未指定起点或从空模板创建时的临时虚拟占位符，配置完成后自动升级替换为 `start`。

#### 配套 DSL 示例

```yaml
- id: 'node_start_ph_01'
  type: custom
  position:
    x: 80
    y: 280
  positionAbsolute:
    x: 80
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: start-placeholder
    title: '开始'
    desc: '点击以配置工作流的启动表单'
```

### 3. End (结束节点)

- **节点标识 (`type`)**：`end`
- **功能职责**：普通工作流 (`workflow`) 的终点出口，将上游各节点生成的数据组织为最终响应 JSON。
- **数据结构与核心属性**：
  - `outputs: Array<{ variable: string; value_selector: string[] }>`：定义导出的字段键名及其对应上游变量路径。

#### 配套 DSL 示例

```yaml
- id: 'node_end_01'
  type: custom
  position:
    x: 1280
    y: 280
  positionAbsolute:
    x: 1280
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: end
    title: '结束'
    desc: '返回最终处理结果'
    outputs:
      - variable: answer
        value_selector: ['node_llm_01', 'text']
      - variable: citations
        value_selector: ['node_retrieval_01', 'result']
      - variable: total_tokens
        value_selector: ['node_llm_01', 'usage.total_tokens']
      - variable: char_count
        value_selector: ['node_code_clean', 'len']
```

### 4. Answer (直接流式回复)

- **节点标识 (`type`)**：`answer`
- **功能职责**：**Chatflow 对话工作流专属**。向终端用户开启流式打字输出，单条路径可放置多个 Answer 进行阶段性应答。
- **数据结构与核心属性**：
  - `answer: string`：回复文本模版，支持使用插值语法嵌入上游变量 `{{#node_id.text#}}`。
  - `variables: Variable[]`：模板中引用的上游变量依赖声明。
- **输出变量**：`answer: string`。

#### 配套 DSL 示例

```yaml
- id: 'node_answer_01'
  type: custom
  position:
    x: 750
    y: 280
  positionAbsolute:
    x: 750
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: answer
    title: '直接回复'
    desc: '向对话流式输出文本'
    answer: "您好！已根据文档完成分析：\n\n{{#node_retrieval_01.result#}}\n\n报告核心结论：\n{{#node_llm_01.text#}}"
    variables:
      - variable: retrieval_result
        value_selector: ['node_retrieval_01', 'result']
      - variable: llm_reply
        value_selector: ['node_llm_01', 'text']
```

### 5. LLM (大语言模型)

- **节点标识 (`type`)**：`llm`
- **功能职责**：调用大语言模型执行自然语言推理、文本生成、总结润色与多模态解析。
- **数据结构与核心属性**：
  - `model: ModelConfig`：包含 `provider`, `name`, `mode`, `completion_params` (`temperature`, `top_p`, `max_tokens` 等)。
  - `model_selector?: string[]`：可绑定至环境变量中的 `LLM` 类型配置。
  - `prompt_template: PromptItem[]`：包含角色定义 (`role`: `system` | `user` | `assistant`) 与文本内容。
  - `memory?: Memory`：会话记忆，`window: { enabled: boolean; size: number }`，以及 `query_prompt_template`。
  - `context: { enabled: boolean; variable_selector: string[] }`：自动注入知识库切片上下文。
  - `vision: { enabled: boolean; configs?: VisionSetting }`：开启图片等多模态识别。
  - `structured_output_enabled?: boolean`：结构化 JSON 输出控制。
  - `structured_output?: StructuredOutput`：指定生成的 JSON Schema 结构。
  - `reasoning_format?: 'tagged' | 'separated'`：深度思考模型推理过程与正文的切分格式。
- **输出变量**：`text: string`, `usage: object` (`prompt_tokens`, `completion_tokens`, `total_tokens`)。

#### 配套 DSL 示例

```yaml
- id: 'node_llm_01'
  type: custom
  position:
    x: 640
    y: 280
  positionAbsolute:
    x: 640
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: llm
    title: 'LLM 分析'
    desc: '深度模型推理'
    model:
      provider: deepseek
      name: deepseek-chat
      mode: chat
      completion_params:
        temperature: 0.3
        max_tokens: 4096
        top_p: 0.95
    prompt_template:
      - role: system
        text: '你是一名资深技术总监，请依据背景资料对方案进行客观评审。'
      - role: user
        text: "用户提问：{{#node_start_01.user_query#}}\n\n参考材料：{{#node_retrieval_01.result#}}"
    context:
      enabled: true
      variable_selector: ['node_retrieval_01', 'result']
    memory:
      window:
        enabled: true
        size: 10
      role_prefix:
        user: 'User'
        assistant: 'AI'
      query_prompt_template: '{{#sys.query#}}'
    vision:
      enabled: false
    structured_output_enabled: false
    error_strategy: retry
    retry_config:
      max_retries: 3
      retry_interval: 1000
```

### 6. Agent (智能体 v1)

- **节点标识 (`type`)**：`agent`
- **功能职责**：经典单体智能体节点，集成了 ReAct 或 Function Calling 自主推理循环与工具调用。
- **数据结构与核心属性**：
  - `agent_strategy_name: string`：推理策略名称（如 `function_calling`, `react`）。
  - `agent_strategy_provider_name: string`：策略提供商。
  - `agent_parameters: ToolVarInputs`：代理绑定的参数与工具列表。
  - `output_schema: Record<string, any>`：预期输出模式。
- **输出变量**：`text: string`, `thought: string`, `tool_calls: array[object]`。

#### 配套 DSL 示例

```yaml
- id: 'node_agent_01'
  type: custom
  position:
    x: 600
    y: 280
  positionAbsolute:
    x: 600
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: agent
    title: '联网检索 Agent'
    desc: '自主规划多步骤工具调用'
    agent_strategy_name: 'function_calling'
    agent_strategy_provider_name: 'openai'
    agent_parameters:
      model:
        provider: openai
        name: gpt-4o
        mode: chat
      instruction: '遇到涉及最新事实的内容，必须调用网络搜索工具获取最新信息。'
      max_iteration: 5
      tools:
        - provider_id: 'google'
          provider_type: 'builtin'
          tool_name: 'google_search'
          tool_label: 'Google Search'
    output_schema:
      type: object
      properties:
        text: { type: string }
```

### 7. AgentV2 (多智能体 Roster 智能体 v2)

- **节点标识 (`type`)**：`agent-v2`
- **功能职责**：Dify 2.0 多智能体架构节点，支持绑定团队名单成员 (`roster_agent`) 或内联快照代理 (`inline_agent`)，实现群体多 Agent 协作。
- **数据结构与核心属性**：
  - `agent_node_kind: 'dify_agent'`：固定标识。
  - `agent_binding: AgentBinding`：包含 `binding_type` (`roster_agent` | `inline_agent`), `agent_id`, `current_snapshot_id`。
  - `agent_task: string`：分派给该 Agent 的任务描述。
  - `agent_declared_outputs: DeclaredOutputConfig[]`：声明式输出模式。
  - `version: '2'`。
- **输出变量**：Agent 返回的结构化输出集合与执行结果文本。

#### 配套 DSL 示例

```yaml
- id: 'node_agent_v2_01'
  type: custom
  position:
    x: 620
    y: 280
  positionAbsolute:
    x: 620
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: agent-v2
    title: '代码审查专家'
    desc: '基于专家名录的独立 Agent 节点'
    agent_node_kind: 'dify_agent'
    version: '2'
    agent_binding:
      binding_type: 'roster_agent'
      agent_id: 'roster_code_auditor_uuid'
      current_snapshot_id: 'snapshot_v2_release'
    agent_task: '审查代码安全性并输出漏洞严重等级'
    agent_declared_outputs:
      - name: 'vulnerability_score'
        type: 'number'
        description: '安全威胁评分'
      - name: 'report_markdown'
        type: 'string'
        description: '详细审计报告'
```

### 8. KnowledgeRetrieval (知识库检索与召回)

- **节点标识 (`type`)**：`knowledge-retrieval`
- **功能职责**：针对一个或多个知识库进行文本切片召回，支持混合检索、Rerank 与元数据过滤。
- **数据结构与核心属性**：
  - `query_variable_selector: string[]`：检索 Query 变量来源。
  - `dataset_ids: string[]`：目标知识库 ID 列表。
  - `retrieval_mode: 'single' | 'multiple'`：检索模式。
  - `multiple_retrieval_config`: `top_k`, `score_threshold`, `reranking_enable`, `reranking_model`, `weights`。
  - `metadata_filtering_mode`: `disabled` | `automatic` | `manual`。
  - `metadata_filtering_conditions`: 人工规则条件组。
- **输出变量**：`result: array[object]`（包含 `content`, `title`, `dataset_name`, `score`）。

#### 配套 DSL 示例

```yaml
- id: 'node_retrieval_01'
  type: custom
  position:
    x: 360
    y: 280
  positionAbsolute:
    x: 360
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: knowledge-retrieval
    title: '产品文档检索'
    desc: '多库混合检索与加权精排'
    query_variable_selector: ['node_start_01', 'user_query']
    dataset_ids:
      - 'dataset_crypto_id_001'
      - 'dataset_crypto_id_002'
    retrieval_mode: multiple
    multiple_retrieval_config:
      top_k: 4
      score_threshold: 0.65
      reranking_enable: true
      reranking_model:
        provider: cohere
        model: rerank-v3.5
      weights:
        weight_type: custom
        vector_setting:
          vector_weight: 0.7
          embedding_provider_name: openai
          embedding_model_name: text-embedding-3-large
        keyword_setting:
          keyword_weight: 0.3
    metadata_filtering_mode: manual
    metadata_filtering_conditions:
      logical_operator: and
      conditions:
        - id: 'cond_category'
          name: 'doc_type'
          comparison_operator: '='
          value: 'official_api'
```

### 9. KnowledgeBase / KnowledgeIndex (知识库动态索引)

- **节点标识 (`type`)**：`knowledge-index`
- **功能职责**：在工作流运行阶段将上游文本或文件动态切分、嵌入并写入特定知识库。
- **数据结构与核心属性**：
  - `index_chunk_variable_selector: string[]`：待索引数据来源。
  - `chunk_structure`: `text_model` | `hierarchical_model` | `qa_model`。
  - `indexing_technique`: `economy` | `high_quality`。
  - `embedding_model` & `embedding_model_provider`：嵌入模型。
  - `keyword_number`: 关键词抽取数。
  - `retrieval_model`: 配套检索配置。
- **输出变量**：`document_id: string`, `status: string`。

#### 配套 DSL 示例

```yaml
- id: 'node_knowledge_index_01'
  type: custom
  position:
    x: 960
    y: 280
  positionAbsolute:
    x: 960
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: knowledge-index
    title: '自动知识入库'
    desc: '写入沉淀为新知识库分块'
    index_chunk_variable_selector: ['node_code_clean', 'result']
    chunk_structure: text_model
    indexing_technique: high_quality
    embedding_model: text-embedding-3-large
    embedding_model_provider: openai
    keyword_number: 8
    retrieval_model:
      search_method: semantic_search
      reranking_enable: false
      top_k: 3
      score_threshold_enabled: true
      score_threshold: 0.6
```

### 10. DataSource (外部数据源)

- **节点标识 (`type`)**：`datasource`
- **功能职责**：连接第三方异构源（如 Notion、Confluence、AWS S3、Google Drive 等）拉取数据进入流水线。
- **数据结构与核心属性**：
  - `provider_type`: 数据源驱动类别。
  - `datasource_name: string`: 数据源标识。
  - `datasource_parameters: ToolVarInputs`: 数据源入参配置。
  - `fileExtensions?: string[]`: 文件后缀列表。
- **输出变量**：`files: array[file]`, `metadata: object`。

#### 配套 DSL 示例

```yaml
- id: 'node_datasource_01'
  type: custom
  position:
    x: 80
    y: 120
  positionAbsolute:
    x: 80
    y: 120
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: datasource
    title: 'Notion 知识同步'
    desc: '拉取指定页面的最新内容'
    provider_type: notion
    provider_name: 'Notion'
    datasource_name: 'notion_doc_pull'
    datasource_label: 'Notion Document Pull'
    plugin_id: 'notion_connector'
    fileExtensions: ['md', 'pdf']
    datasource_parameters:
      page_id:
        type: constant
        value: 'notion_page_abc123'
```

### 11. DataSourceEmpty (空数据源占位节点)

- **节点标识 (`type`)**：`datasource-empty`
- **功能职责**：画布上数据源未配置时的虚拟占位节点。

#### 配套 DSL 示例

```yaml
- id: 'node_datasource_empty_01'
  type: custom
  position:
    x: 80
    y: 120
  positionAbsolute:
    x: 80
    y: 120
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: datasource-empty
    title: '数据源'
    desc: '待配置具体云盘或外部接入源'
```

### 12. IfElse (条件分支路由)

- **节点标识 (`type`)**：`if-else`
- **功能职责**：多分支路由决策器，根据上游数据满足的不同条件选择跳转的流向。
- **数据结构与核心属性**：
  - `cases: CaseItem[]`：包含 `case_id`, `logical_operator` (`and` | `or`), `conditions` (包含 `variable_selector`, `comparison_operator`, `value`)。
- **输出桩**：各 `case_id` 对应独立的输出桩；不满足时走 `false` 兜底。

#### 配套 DSL 示例

```yaml
- id: 'node_ifelse_01'
  type: custom
  position:
    x: 580
    y: 280
  positionAbsolute:
    x: 580
    y: 280
  width: 244
  height: 120
  sourcePosition: right
  targetPosition: left
  data:
    type: if-else
    title: '条件分流'
    desc: '按用户等级与加急标记分流'
    cases:
      - case_id: 'vip_branch'
        logical_operator: and
        conditions:
          - id: 'c_vip'
            varType: string
            variable_selector: ['node_start_01', 'priority']
            comparison_operator: '='
            value: '高'
      - case_id: 'urgent_branch'
        logical_operator: or
        conditions:
          - id: 'c_urgent'
            varType: boolean
            variable_selector: ['node_start_01', 'is_urgent']
            comparison_operator: '='
            value: true
```

### 13. QuestionClassifier (问题意图分类器)

- **节点标识 (`type`)**：`question-classifier`
- **功能职责**：由 LLM 担当分类器，根据语义将用户输入划分到若干预定义类别，并在画布中生成对应的物理分支。
- **数据结构与核心属性**：
  - `model: ModelConfig`: 轻量或主力模型。
  - `query_variable_selector: string[]`: 待分类文本。
  - `classes: Array<{ id: string; name: string }>`: 分类类别。
  - `instruction: string`: 规则指导词。
- **输出变量**：`class_name: string`。

#### 配套 DSL 示例

```yaml
- id: 'node_classifier_01'
  type: custom
  position:
    x: 400
    y: 280
  positionAbsolute:
    x: 400
    y: 280
  width: 244
  height: 110
  sourcePosition: right
  targetPosition: left
  data:
    type: question-classifier
    title: '意图分类器'
    desc: '划分用户诉求类别'
    query_variable_selector: ['node_start_01', 'user_query']
    model:
      provider: openai
      name: gpt-4o-mini
      mode: chat
      completion_params:
        temperature: 0.1
    classes:
      - id: 'c_billing'
        name: '财务账单'
      - id: 'c_tech'
        name: '技术故障'
      - id: 'c_feedback'
        name: '建议反馈'
    instruction: '分析输入并精准归类到上述 3 个意图之一中。'
```

### 14. Iteration (迭代处理容器)

- **节点标识 (`type`)**：`iteration`
- **功能职责**：容器型节点（类似 `for-each`），内部可编排子网络，按项遍历处理输入数组。
- **数据结构与核心属性**：
  - `iterator_selector: string[]`: 待迭代数组。
  - `iterator_input_type: VarType`: 元素类型。
  - `output_selector: string[]`: 每次迭代输出要收集的子节点变量。
  - `output_type: VarType`: 收集的新数组类型。
  - `is_parallel: boolean`: 并行开关。
  - `parallel_nums: number`: 并发数 (1~10)。
  - `error_handle_mode`: `terminated` | `continue-on-error` | `remove-abnormal-output`。
  - `flatten_output: boolean`: 是否拍平。
- **输出变量**：`output: array[any]`。

#### 配套 DSL 示例

```yaml
- id: 'node_iteration_01'
  type: custom
  position:
    x: 420
    y: 180
  positionAbsolute:
    x: 420
    y: 180
  width: 620
  height: 360
  sourcePosition: right
  targetPosition: left
  data:
    type: iteration
    title: '切片并发处理'
    desc: '并发对所有召回切片进行摘要总结'
    iterator_selector: ['node_retrieval_01', 'result']
    iterator_input_type: object
    output_selector: ['node_llm_inside_iter', 'text']
    output_type: array[string]
    is_parallel: true
    parallel_nums: 4
    error_handle_mode: continue-on-error
    flatten_output: false
```

### 15. IterationStart (迭代起点虚拟锚点)

- **节点标识 (`type`)**：`iteration-start`
- **功能职责**：Iteration 容器内部专用的起始锚点，自动注入当前轮次正在处理的对象。
- **输出变量**：`item: any`（当前项）, `index: number`（当前索引）。

#### 配套 DSL 示例

```yaml
- id: 'node_iter_start_01'
  type: custom-iteration-start
  parentId: 'node_iteration_01'
  extent: parent
  expandParent: false
  zIndex: 1001
  position:
    x: 40
    y: 130
  positionAbsolute:
    x: 460
    y: 310
  width: 180
  height: 60
  sourcePosition: right
  targetPosition: left
  data:
    type: iteration-start
    title: '迭代开始'
    desc: '提供单个 item 和 index'
    isInIteration: true
    iteration_id: 'node_iteration_01'
```

### 16. Loop (循环控制容器)

- **节点标识 (`type`)**：`loop`
- **功能职责**：条件循环容器（类似 `while`），支持维护循环内部累加状态，直至满足终止规则或超出轮次限制。
- **数据结构与核心属性**：
  - `loop_count: number`: 最大允许循环轮次。
  - `logical_operator`: `and` | `or`。
  - `break_conditions: Condition[]`: 退出条件。
  - `loop_variables: LoopVariable[]`: 循环状态变量列表。
  - `error_handle_mode`: 异常处理。

#### 配套 DSL 示例

```yaml
- id: 'node_loop_01'
  type: custom
  position:
    x: 450
    y: 180
  positionAbsolute:
    x: 450
    y: 180
  width: 640
  height: 380
  sourcePosition: right
  targetPosition: left
  data:
    type: loop
    title: '任务轮询循环'
    desc: '轮询异步任务直到状态为 SUCCESS'
    loop_count: 10
    logical_operator: and
    break_conditions:
      - id: 'c_finish'
        varType: string
        variable_selector: ['node_http_check', 'body.status']
        comparison_operator: '='
        value: 'SUCCESS'
    error_handle_mode: terminated
    loop_variables:
      - id: 'lvar_retry'
        label: '重试计数器'
        var_type: number
        value_type: constant
        value: 0
```

### 17. LoopStart (循环起点虚拟锚点)

- **节点标识 (`type`)**：`loop-start`
- **功能职责**：Loop 容器内部专属起点，提供当前循环轮次与累积变量的读取。
- **输出变量**：`index: number`，以及各 `loop_variables` 的即时值。

#### 配套 DSL 示例

```yaml
- id: 'node_loop_start_01'
  type: custom-loop-start
  parentId: 'node_loop_01'
  extent: parent
  expandParent: false
  zIndex: 1001
  position:
    x: 40
    y: 140
  positionAbsolute:
    x: 490
    y: 320
  width: 180
  height: 60
  sourcePosition: right
  targetPosition: left
  data:
    type: loop-start
    title: '循环开始'
    desc: '提供当前循环计数值'
    isInLoop: true
    loop_id: 'node_loop_01'
```

### 18. LoopEnd (退出循环动作)

- **节点标识 (`type`)**：`loop-end`
- **功能职责**：在 Loop 内部子网络中使用，流程只要流经该节点，立即提前打破并终结该循环。

#### 配套 DSL 示例

```yaml
- id: 'node_loop_end_01'
  type: custom
  parentId: 'node_loop_01'
  extent: parent
  expandParent: false
  zIndex: 1001
  position:
    x: 390
    y: 140
  positionAbsolute:
    x: 840
    y: 320
  width: 180
  height: 60
  sourcePosition: right
  targetPosition: left
  data:
    type: loop-end
    title: '退出循环'
    desc: '状态满足，立即跳出循环'
    isInLoop: true
    loop_id: 'node_loop_01'
```

### 19. Code (沙箱代码执行)

- **节点标识 (`type`)**：`code`
- **功能职责**：在安全沙箱容器中执行 Python 3 或 JavaScript 代码，进行复杂数学运算与数据结构清洗。
- **数据结构与核心属性**：
  - `code_language: 'python3' | 'javascript'`。
  - `code: string`: 函数源代码。
  - `variables: Variable[]`: 传入参数绑定映射。
  - `outputs: OutputVar`: 输出字段键名与强类型定义字典。

#### 配套 DSL 示例

```yaml
- id: 'node_code_clean'
  type: custom
  position:
    x: 880
    y: 280
  positionAbsolute:
    x: 880
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: code
    title: '文本清洗处理'
    desc: 'Python 文本归一化与统计'
    code_language: python3
    code: |
      def main(raw_text: str, tags: list) -> dict:
          cleaned = raw_text.strip()
          unique_tags = list(set(tags or []))
          return {
              "clean_text": cleaned,
              "len": len(cleaned),
              "tags_count": len(unique_tags)
          }
    variables:
      - variable: raw_text
        value_selector: ['node_llm_01', 'text']
      - variable: tags
        value_selector: ['node_extract_01', 'tags']
    outputs:
      clean_text:
        type: string
      len:
        type: number
      tags_count:
        type: number
```

### 20. TemplateTransform (Jinja2 模板转换)

- **节点标识 (`type`)**：`template-transform`
- **功能职责**：轻量级模板渲染引擎，采用 Jinja2 语法进行多字符串拼接、结构化格式排版。
- **数据结构与核心属性**：
  - `template: string`: 模板文本。
  - `variables: Variable[]`: 绑定的变量列表。
- **输出变量**：`output: string`。

#### 配套 DSL 示例

```yaml
- id: 'node_template_01'
  type: custom
  position:
    x: 760
    y: 280
  positionAbsolute:
    x: 760
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: template-transform
    title: '工单通知模板'
    desc: 'Jinja2 格式化组装消息'
    template: |
      【工单提醒】
      编号: {{ ticket_id }}
      申请人: {{ applicant }}
      咨询摘要:
      {{ summary }}
    variables:
      - variable: ticket_id
        value_selector: ['sys', 'workflow_run_id']
      - variable: applicant
        value_selector: ['sys', 'user_id']
      - variable: summary
        value_selector: ['node_code_clean', 'clean_text']
```

### 21. VariableAggregator / VariableAssigner (变量聚合器)

- **节点标识 (`type`)**：`variable-aggregator`
- **功能职责**：分支汇聚器。当经历 IF/ELSE 或分类器多路分流时，聚合器将各分支的候选变量汇入单一条目，供下游统一读取。
- **数据结构与核心属性**：
  - `output_type: VarType`: 聚合输出的数据类型。
  - `variables: string[][]`: 各分支候选变量路径集合。
- **输出变量**：`output: any`。

#### 配套 DSL 示例

```yaml
- id: 'node_aggregator_01'
  type: custom
  position:
    x: 900
    y: 280
  positionAbsolute:
    x: 900
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: variable-aggregator
    title: '汇聚回答分支'
    desc: '统一多分支的回答输出'
    output_type: string
    variables:
      - ['node_llm_vip', 'text']
      - ['node_llm_standard', 'text']
    advanced_settings:
      group_enabled: false
      groups: []
```

### 22. Assigner (变量赋值写入器)

- **节点标识 (`type`)**：`assigner`
- **功能职责**：状态修改器。专门对全局环境变量或对话会话变量（`conversation_variables`）进行写入或算术更新。
- **数据结构与核心属性**：
  - `version: "2"`。
  - `items: AssignerNodeOperation[]`: 包含 `variable_selector`, `input_type` (`variable` | `constant`), `operation` (11 种 WriteMode), `value`。

#### 配套 DSL 示例

```yaml
- id: 'node_assigner_01'
  type: custom
  position:
    x: 780
    y: 280
  positionAbsolute:
    x: 780
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: assigner
    title: '累加会话计数'
    desc: '自增会话轮次并记录用户画像'
    version: '2'
    items:
      - variable_selector: ['conversation', 'interaction_count']
        input_type: constant
        operation: '+='
        value: 1
      - variable_selector: ['conversation', 'history_topics']
        input_type: variable
        operation: 'append'
        value: ['node_classifier_01', 'class_name']
```

### 23. ParameterExtractor (结构化参数提取器)

- **节点标识 (`type`)**：`parameter-extractor`
- **功能职责**：利用 LLM 将非结构化自然语言根据给定字段定义直接抽取为 JSON 字段。
- **数据结构与核心属性**：
  - `model: ModelConfig`: 推理模型。
  - `query: string[]`: 输入变量。
  - `reasoning_mode`: `prompt` | `function_call`。
  - `parameters: Param[]`: 字段清单（名称、类型、必填、选项）。
  - `instruction: string`: 规则补充。
- **输出变量**：提取到的所有同名键、`__is_success: number`, `__reason: string`。

#### 配套 DSL 示例

```yaml
- id: 'node_param_extract_01'
  type: custom
  position:
    x: 520
    y: 280
  positionAbsolute:
    x: 520
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: parameter-extractor
    title: '提取票务信息'
    desc: '从问答中结构化抽取参数'
    model:
      provider: openai
      name: gpt-4o-mini
      mode: chat
    query: ['node_start_01', 'user_query']
    reasoning_mode: function_call
    parameters:
      - name: 'departure'
        type: string
        description: '出发城市'
        required: true
      - name: 'destination'
        type: string
        description: '到达城市'
        required: true
      - name: 'travel_date'
        type: string
        description: '出行日期 YYYY-MM-DD'
        required: true
      - name: 'passengers'
        type: number
        description: '同行人数'
        required: false
    instruction: '只从文本中抽取确凿的事实，不要擅自推断。'
```

### 24. DocExtractor (文档解析提取器)

- **节点标识 (`type`)**：`document-extractor`
- **功能职责**：接收文件对象（PDF, Word, Markdown, TXT, HTML 等），解析其内部内容并导出纯文本。
- **数据结构与核心属性**：
  - `variable_selector: string[]`: 文件变量来源。
  - `is_array_file: boolean`: 是否为文件列表。
- **输出变量**：`text: string`。

#### 配套 DSL 示例

```yaml
- id: 'node_doc_extract_01'
  type: custom
  position:
    x: 320
    y: 280
  positionAbsolute:
    x: 320
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: document-extractor
    title: '文档内容解析'
    desc: '解析用户上传的 PDF 协议'
    variable_selector: ['node_start_01', 'doc_file']
    is_array_file: false
```

### 25. ListFilter (列表筛选操作器)

- **节点标识 (`type`)**：`list-operator`
- **功能职责**：集合运算器，针对数组执行类 SQL 操作（过滤 Filter、提取 Extract、排序 Order By、切片 Limit）。
- **数据结构与核心属性**：
  - `variable: string[]`: 目标数组变量。
  - `filter_by`: 过滤规则与比较符。
  - `order_by`: 排序字段与升降序。
  - `limit`: 最大保留数量限制。
- **输出变量**：`result: array[any]`。

#### 配套 DSL 示例

```yaml
- id: 'node_list_filter_01'
  type: custom
  position:
    x: 520
    y: 280
  positionAbsolute:
    x: 520
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: list-operator
    title: '高质量切片筛选'
    desc: '过滤相似度 > 0.7 并按相似度降序取前 3 条'
    variable: ['node_retrieval_01', 'result']
    var_type: array[object]
    item_var_type: object
    filter_by:
      enabled: true
      conditions:
        - key: 'score'
          comparison_operator: '>'
          value: 0.7
    order_by:
      enabled: true
      key: 'score'
      value: desc
    limit:
      enabled: true
      size: 3
```

### 26. HttpRequest (HTTP 客户端请求)

- **节点标识 (`type`)**：`http-request`
- **功能职责**：发起外部 RESTful HTTP API 通讯，实现与其他系统的双向整合。
- **数据结构与核心属性**：
  - `method`: `get` | `post` | `head` | `patch` | `put` | `delete`。
  - `url`: 请求地址（支持 `{{#node.var#}}` 插值）。
  - `headers`: 请求头字典/文本。
  - `body`: 类型包含 `json`, `form-data`, `raw-text` 等。
  - `authorization`: 凭证配置 (`bearer`, `api-key`, `basic`)。
  - `timeout`: 包含连接、读取、写入超时限制。
- **输出变量**：`status_code: number`, `body: any`, `headers: object`, `files: array[file]`。

#### 配套 DSL 示例

```yaml
- id: 'node_http_request_01'
  type: custom
  position:
    x: 740
    y: 280
  positionAbsolute:
    x: 740
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: http-request
    title: '同步至 CRM'
    desc: '发送 POST 请求创建客诉单'
    method: post
    url: '{{#env.API_GATEWAY#}}/api/v1/tickets'
    headers: 'Content-Type: application/json'
    params: 'source=dify'
    body:
      type: json
      data: |
        {
          "user_id": "{{#sys.user_id#}}",
          "content": "{{#node_start_01.user_query#}}",
          "score": {{#node_code_clean.len#}}
        }
    authorization:
      type: api-key
      config:
        type: bearer
        api_key: '{{#env.THIRD_PARTY_SECRET#}}'
        header: 'Authorization'
    timeout:
      max_connect_timeout: 10
      max_read_timeout: 60
      max_write_timeout: 30
    ssl_verify: true
```

### 27. Tool (工具生态与 MCP)

- **节点标识 (`type`)**：`tool`
- **功能职责**：执行 Dify 内置工具（Google、DALL-E 等）、OpenAPI 自定义工具、封装的工作流工具或标准 MCP 服务器工具。
- **数据结构与核心属性**：
  - `provider_id`: 工具提供商 ID。
  - `provider_type`: `builtin` | `custom` | `workflow` | `mcp`。
  - `tool_name`: 函数名称。
  - `tool_parameters`: 参数键值与变量绑定字典。
- **输出变量**：`text: string`, `files: array[file]`, `json: any`。

#### 配套 DSL 示例

```yaml
- id: 'node_tool_search_01'
  type: custom
  position:
    x: 620
    y: 280
  positionAbsolute:
    x: 620
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: tool
    title: 'Google 搜索工具'
    desc: '调用官方搜索引擎'
    provider_id: 'google'
    provider_type: 'builtin'
    provider_name: 'Google'
    tool_name: 'google_search'
    tool_label: 'Google Search'
    plugin_unique_identifier: 'langgenius/google:0.0.2'
    tool_parameters:
      query:
        type: variable
        value: ['node_start_01', 'user_query']
      num:
        type: constant
        value: 5
    tool_configurations: {}
```

### 28. HumanInput (人机协同与审批暂停)

- **节点标识 (`type`)**：`human-input`
- **功能职责**：执行至此会挂起工作流，发送通知并等待人工审核、填写交互表单或做出选项决策。
- **数据结构与核心属性**：
  - `delivery_methods`: 通知渠道（`webapp`, `email`, `slack`, `teams`, `discord`）。
  - `form_content`: 指导说明。
  - `inputs`: 动态待填写表单字段。
  - `user_actions`: 操作按钮与样式。
  - `timeout`: 超时阈值与时间单位。
- **输出变量**：`action: string`（点击按钮 ID）, `form_data: object`（表单录入值）。

#### 配套 DSL 示例

```yaml
- id: 'node_human_input_01'
  type: custom
  position:
    x: 820
    y: 280
  positionAbsolute:
    x: 820
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: human-input
    title: '主管人工审批'
    desc: '挂起并等待主管签署审核决议'
    delivery_methods:
      - id: 'dm_email'
        type: email
        enabled: true
        config:
          recipients:
            whole_workspace: false
            items:
              - type: member
                email: 'manager@company.com'
          subject: '待审批工单提醒'
          body: '有新的高优先级业务需要您介入审批。'
          debug_mode: false
    form_content: "### 报销单核实\n申请人: {{#sys.user_id#}}\n申报金额: {{#node_code_clean.len#}}"
    inputs:
      - type: paragraph
        variable: 'manager_note'
        label: '批注意见'
        required: true
    user_actions:
      - id: 'action_approve'
        title: '审核通过'
        button_type: primary
      - id: 'action_reject'
        title: '驳回修改'
        button_type: ghost
    timeout: 48
    timeout_unit: hour
```

### 29. TriggerSchedule (定时调度触发器)

- **节点标识 (`type`)**：`trigger-schedule`
- **功能职责**：定时拉起工作流运行。
- **数据结构与核心属性**：
  - `mode`: `visual` | `cron`。
  - `cron_expression`: 标准 Cron 字符串。
  - `timezone`: 时区标识。
- **输出变量**：`trigger_time: number`, `execution_id: string`。

#### 配套 DSL 示例

```yaml
- id: 'node_trigger_schedule_01'
  type: custom
  position:
    x: 80
    y: 280
  positionAbsolute:
    x: 80
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: trigger-schedule
    title: '每日早报定时触发'
    desc: '每个工作日早晨 8:30 自动执行'
    mode: cron
    cron_expression: '30 8 * * 1-5'
    timezone: 'Asia/Shanghai'
```

### 30. TriggerWebhook (外部 Webhook 触发器)

- **节点标识 (`type`)**：`trigger-webhook`
- **功能职责**：对外暴露 HTTP POST 回调地址，响应外部系统的推送事件。
- **数据结构与核心属性**：
  - `webhook_url`: 生成的端点。
  - `method`: 固定为 POST。
  - `headers`, `params`, `body`: 入参 Schema。
- **输出变量**：`headers: object`, `body: object`，以及 Body 顶层键拆分出的变量。

#### 配套 DSL 示例

```yaml
- id: 'node_trigger_webhook_01'
  type: custom
  position:
    x: 80
    y: 280
  positionAbsolute:
    x: 80
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: trigger-webhook
    title: 'Webhook 接收器'
    desc: '响应外部推送的事件消息'
    webhook_url: ''
    method: POST
    content_type: 'application/json'
    async_mode: false
    status_code: 200
    response_body: '{"status":"success"}'
    headers:
      - name: 'X-Signature-Token'
        required: true
    params: []
    body:
      - name: 'event_type'
        type: string
        required: true
      - name: 'payload'
        type: object
        required: true
```

### 31. TriggerPlugin (插件订阅事件触发器)

- **节点标识 (`type`)**：`trigger-plugin`
- **功能职责**：监听 Dify 插件生态中注册的第三方 Webhook 事件（如 GitHub Push、Slack 收到艾特等）。
- **数据结构与核心属性**：
  - `plugin_unique_identifier`: 依赖插件唯一标识。
  - `event_name`: 订阅事件名。
  - `event_parameters`: 事件筛选参数。
- **输出变量**：第三方事件投递的 Payload JSON 报文。

#### 配套 DSL 示例

```yaml
- id: 'node_trigger_plugin_01'
  type: custom
  position:
    x: 80
    y: 280
  positionAbsolute:
    x: 80
    y: 280
  width: 244
  height: 98
  sourcePosition: right
  targetPosition: left
  data:
    type: trigger-plugin
    title: 'Slack 消息监听'
    desc: '监听机器人被艾特的事件'
    provider_id: 'slack'
    provider_type: 'builtin'
    provider_name: 'Slack'
    event_name: 'app_mention'
    event_label: 'App Mention'
    plugin_unique_identifier: 'langgenius/slack:0.0.1'
    event_parameters: {}
    event_configurations:
      channel_id: 'C089123456'
    output_schema:
      type: object
      properties:
        user: { type: string }
        text: { type: string }
```

### 32. Note / CustomNote (画布便签注释卡片)

- **节点标识 (`type`)**：`note`（ReactFlow 中节点类型为 `custom-note`）
- **功能职责**：纯视觉辅助节点，放置在画布上用于展示开发说明、阶段说明或架构文档便签，不参与 DAG 执行。
- **数据结构与核心属性**：
  - `text`: 富文本或 Markdown 说明。
  - `theme`: 便签配色，可选 `blue`, `cyan`, `green`, `yellow`, `pink`, `violet`。
  - `author`: 作者名称。
  - `showAuthor`: 是否在便签底部显示署名。
- **输出变量**：无输出变量。

#### 配套 DSL 示例

```yaml
- id: 'node_note_01'
  type: custom-note
  position:
    x: 80
    y: 60
  positionAbsolute:
    x: 80
    y: 60
  width: 320
  height: 140
  zIndex: -1
  data:
    type: note
    title: '便签'
    desc: ''
    text: "## 业务流程说明\n1. 前置节点进行知识召回与分类；\n2. 核心大模型仅负责语义推断；\n3. 最终由 Python 代码节点完成数据校验。"
    theme: blue
    author: '架构师 Owen'
    showAuthor: true
```

## 四、Dify DSL 核心数据规范与 Schema 详解

### 1. DSL 顶层框架与应用模式元数据

标准的 Dify DSL 文件采用 YAML 格式持久化，顶级架构模型如下：

```yaml
version: 0.7.0 # DSL 标准版本 (常量 CURRENT_APP_DSL_VERSION)
kind: app # 类型固定为 app
app: # 应用本体元信息
  name: '企业智能文档审核工作流' # 应用名称
  mode: workflow # 模式: workflow (普通工作流) 或 advanced-chat (对话工作流)
  icon: '📑' # 应用图标 (Emoji 字符或文件引用)
  icon_type: emoji # 图标类型: emoji 或 image
  icon_background: '#EFF6FF' # 图标背景色 HEX
  description: '全自动对合同文件进行结构化解析与合规性审查'
  use_icon_as_answer_icon: false # 是否以应用图标充当机器人头像

workflow: # 核心图编排配置
  version: '0.1' # 内部工作流图格式版本
  graph:
    viewport:
      x: 100.0
      y: 50.0
      zoom: 0.85
    nodes: []
    edges: []
  features: {}
  environment_variables: []
  conversation_variables: []

dependencies: # 声明依赖的外部插件或工具包
  - plugin_unique_identifier: 'langgenius/google:0.0.2'
    type: tool
```

### 2. Graph 画布拓扑规范 (Nodes, Edges, Viewport)

`workflow.graph` 真实还原了图形化画布的绝对坐标与数据连接关系：

```yaml
graph:
  viewport: # 视口初始中心与缩放度
    x: 100.0
    y: 50.0
    zoom: 0.85

  nodes: # 节点列表
    - id: '1720000000001' # 节点全局唯一 ID (字符串)
      type: custom # 画布组件类型: custom (普通节点), custom-note (便签), custom-iteration-start 等
      position: # 相对父级/画布的原点 X/Y 像素坐标
        x: 240
        y: 180
      positionAbsolute: # 绝对坐标
        x: 240
        y: 180
      width: 244 # 节点卡片物理宽度 (普通节点默认 240~244)
      height: 98 # 节点卡片物理高度
      selected: false # 选中状态
      sourcePosition: right # 输出连线桩默认朝向 (右侧)
      targetPosition: left # 输入连线桩默认朝向 (左侧)
      data: # 节点的业务属性字典 (详见前文各节点规格)
        type: llm
        title: 'LLM 分析'
        desc: ''

  edges: # 有向边列表
    - id: 'edge_start_to_llm' # 连线唯一 ID
      source: '1720000000001' # 起始节点 ID
      target: '1720000000002' # 目标节点 ID
      sourceHandle: 'source' # 起始桩 ID (普通节点为 'source', IfElse 分支为 'true'/'false'/case_id)
      targetHandle: 'target' # 目标桩 ID (通常为 'target')
      type: custom # 连线渲染类型 (默认 custom)
      zIndex: 0
      data: # 连线附带的元数据
        sourceType: start # 源节点 BlockEnum
        targetType: llm # 目标节点 BlockEnum
        isInIteration: false # 是否处于迭代内部
        isInLoop: false # 是否处于循环内部
        _hovering: false
```

### 3. 容器节点与父子嵌套布局规范 (parentId, extent)

在 Dify 中，`Iteration`（迭代）和 `Loop`（循环）是容器型节点。位于容器内部的子节点遵循以下约束：

1. **父子指针绑定**：子节点必须指定 `parentId: "<container_node_id>"`。
2. **物理坐标约束**：子节点具备 `extent: parent` 且 `expandParent: false`，位置为相对父容器坐标。
3. **分层 zIndex 规范**：便签为 `-1`，普通节点为 `0`，容器外框为 `1`，嵌套内部子节点为 `1001`。
4. **内部标记**：子节点的 `data.isInIteration` 或 `data.isInLoop` 为 `true`，并指向父 ID。

### 4. Features 高级功能特性字典

```yaml
features:
  file_upload:
    enabled: true
    allowed_file_types:
      - image
      - document
      - custom
    allowed_file_extensions:
      - pdf
      - docx
      - txt
      - png
      - jpg
    allowed_file_upload_methods:
      - local_file
      - remote_url
    number_limits: 5
  speech_to_text:
    enabled: false
  text_to_speech:
    enabled: false
    language: 'zh-Hans'
    voice: 'zh-CN-XiaoxiaoNeural'
  retriever_resource:
    enabled: true
  suggested_questions_after_answer:
    enabled: true
```

### 5. 变量寻址与解析语法 (Variable Selector & Interpolation)

- **变量选择器（Array 语法）**：
  - 节点变量：`["<node_id>", "<variable_key>"]`，如 `["node_llm_01", "text"]`。
  - 系统变量：`["sys", "<variable_name>"]`（`query`, `files`, `user_id`, `app_id`, `workflow_id`, `workflow_run_id`, `conversation_id`, `dialogue_count`, `timestamp`）。
  - 环境变量：`["env", "<env_key>"]`。
  - 会话变量：`["conversation", "<var_name>"]`。
- **模版插值语法**：
  - 在 Prompt、Jinja2 模板、Answer 回复中嵌入：`{{#<node_id>.<key>#}}`，如 `{{#node_start_01.user_query#}}`。

### 6. 全局环境变量与会话持久变量规范

```yaml
environment_variables:
  - id: 'env_01'
    name: 'API_GATEWAY'
    value_type: string # string | number | secret | llm
    value: 'https://api.internal.com'
    description: '网关地址'
  - id: 'env_02'
    name: 'THIRD_PARTY_SECRET'
    value_type: secret
    value: ''
    description: '导出时自动脱敏'
  - id: 'env_03'
    name: 'DEFAULT_LLM'
    value_type: llm
    value:
      provider: deepseek
      name: deepseek-chat
      mode: chat
      completion_params:
        temperature: 0.2

conversation_variables:
  - id: 'conv_01'
    name: 'interaction_count'
    value_type: number
    value: 0
    description: '记录多轮互动次数'
  - id: 'conv_02'
    name: 'history_topics'
    value_type: array[string]
    value: []
    description: '历史涉及的意图列表'
```

## 五、生产级端到端完整 DSL YAML 范例

以下为一份完全合规的生产环境工作流 DSL 范例，串联了 **Start 输入**、**知识库检索**、**IF/ELSE 条件路由**、**双分支 LLM / Code 规整**，到最终 **End 聚合输出** 的完整链路：

```yaml
version: 0.7.0
kind: app
app:
  name: '企业级合规问答全功能流水线'
  mode: workflow
  icon: '⚖️'
  icon_type: emoji
  icon_background: '#FEF3C7'
  description: '端到端演示 Start -> KnowledgeRetrieval -> IfElse -> LLM/Code -> End 完整流程'
  use_icon_as_answer_icon: false

workflow:
  version: '0.1'
  graph:
    viewport:
      x: 30.0
      y: 60.0
      zoom: 0.85
    nodes:
      - id: 'node_start'
        type: custom
        position: { x: 60, y: 240 }
        positionAbsolute: { x: 60, y: 240 }
        width: 244
        height: 98
        sourcePosition: right
        targetPosition: left
        data:
          type: start
          title: '开始'
          desc: '录入问题与参数'
          variables:
            - variable: question
              label: '用户咨询内容'
              type: paragraph
              required: true
              max_length: 1000
            - variable: enable_strict_mode
              label: '是否启用严格审查模式'
              type: checkbox
              required: false
              default: false

      - id: 'node_retrieval'
        type: custom
        position: { x: 360, y: 240 }
        positionAbsolute: { x: 360, y: 240 }
        width: 244
        height: 98
        sourcePosition: right
        targetPosition: left
        data:
          type: knowledge-retrieval
          title: '法规知识检索'
          desc: '检索规章制度切片'
          query_variable_selector: ['node_start', 'question']
          dataset_ids:
            - 'dataset_encrypted_hash_01'
          retrieval_mode: multiple
          multiple_retrieval_config:
            top_k: 4
            score_threshold: 0.65
            reranking_enable: true
            reranking_model:
              provider: bce
              model: bge-reranker-large
            weights:
              weight_type: custom_type
              vector_setting:
                vector_weight: 0.7
                embedding_provider_name: openai
                embedding_model_name: text-embedding-3-large
              keyword_setting:
                keyword_weight: 0.3
          metadata_filtering_mode: disabled

      - id: 'node_ifelse'
        type: custom
        position: { x: 660, y: 240 }
        positionAbsolute: { x: 660, y: 240 }
        width: 244
        height: 120
        sourcePosition: right
        targetPosition: left
        data:
          type: if-else
          title: '严格度判断'
          desc: '路由到不同模型'
          cases:
            - case_id: 'strict_case'
              logical_operator: and
              conditions:
                - id: 'cond_1'
                  varType: boolean
                  variable_selector: ['node_start', 'enable_strict_mode']
                  comparison_operator: '='
                  value: true

      - id: 'node_llm_strict'
        type: custom
        position: { x: 980, y: 120 }
        positionAbsolute: { x: 980, y: 120 }
        width: 244
        height: 98
        sourcePosition: right
        targetPosition: left
        data:
          type: llm
          title: '严格合规审查 LLM'
          desc: '采用高质量模型严谨审查'
          model:
            provider: deepseek
            name: deepseek-reasoner
            mode: chat
            completion_params:
              temperature: 0.1
          prompt_template:
            - role: system
              text: '你是一名权威法律合规总监，请依据参考文档以极度审慎客观的态度审查问题。'
            - role: user
              text: "咨询问题：{{#node_start.question#}}\n\n参考依据：{{#node_retrieval.result#}}"
          context:
            enabled: false
          vision:
            enabled: false

      - id: 'node_llm_fast'
        type: custom
        position: { x: 980, y: 360 }
        positionAbsolute: { x: 980, y: 360 }
        width: 244
        height: 98
        sourcePosition: right
        targetPosition: left
        data:
          type: llm
          title: '通用快速响应 LLM'
          desc: '采用通用快速大模型'
          model:
            provider: deepseek
            name: deepseek-chat
            mode: chat
            completion_params:
              temperature: 0.6
          prompt_template:
            - role: system
              text: '你是一名企业答疑助手，请根据资料清晰简要回答。'
            - role: user
              text: "问题：{{#node_start.question#}}\n\n资料：{{#node_retrieval.result#}}"
          context:
            enabled: false
          vision:
            enabled: false

      - id: 'node_aggregator'
        type: custom
        position: { x: 1280, y: 240 }
        positionAbsolute: { x: 1280, y: 240 }
        width: 244
        height: 98
        sourcePosition: right
        targetPosition: left
        data:
          type: variable-aggregator
          title: '合并回答分支'
          desc: '汇聚双分支输出'
          output_type: string
          variables:
            - ['node_llm_strict', 'text']
            - ['node_llm_fast', 'text']

      - id: 'node_code_stats'
        type: custom
        position: { x: 1580, y: 240 }
        positionAbsolute: { x: 1580, y: 240 }
        width: 244
        height: 98
        sourcePosition: right
        targetPosition: left
        data:
          type: code
          title: '指标统计'
          desc: '计算回答字数与校验完整性'
          code_language: python3
          code: |
            def main(answer_text: str) -> dict:
                clean = answer_text.strip()
                return {
                    "final_reply": clean,
                    "char_count": len(clean),
                    "is_valid": len(clean) > 0
                }
          variables:
            - variable: answer_text
              value_selector: ['node_aggregator', 'output']
          outputs:
            final_reply:
              type: string
            char_count:
              type: number
            is_valid:
              type: boolean

      - id: 'node_end'
        type: custom
        position: { x: 1880, y: 240 }
        positionAbsolute: { x: 1880, y: 240 }
        width: 244
        height: 98
        sourcePosition: right
        targetPosition: left
        data:
          type: end
          title: '结束'
          desc: '返回结构化报告'
          outputs:
            - variable: answer
              value_selector: ['node_code_stats', 'final_reply']
            - variable: length
              value_selector: ['node_code_stats', 'char_count']
            - variable: references
              value_selector: ['node_retrieval', 'result']

    edges:
      - id: 'e_start_retrieval'
        source: 'node_start'
        target: 'node_retrieval'
        sourceHandle: 'source'
        targetHandle: 'target'
        type: custom
        data:
          sourceType: start
          targetType: knowledge-retrieval
      - id: 'e_retrieval_ifelse'
        source: 'node_retrieval'
        target: 'node_ifelse'
        sourceHandle: 'source'
        targetHandle: 'target'
        type: custom
        data:
          sourceType: knowledge-retrieval
          targetType: if-else
      - id: 'e_ifelse_strict'
        source: 'node_ifelse'
        target: 'node_llm_strict'
        sourceHandle: 'strict_case'
        targetHandle: 'target'
        type: custom
        data:
          sourceType: if-else
          targetType: llm
      - id: 'e_ifelse_fast'
        source: 'node_ifelse'
        target: 'node_llm_fast'
        sourceHandle: 'false'
        targetHandle: 'target'
        type: custom
        data:
          sourceType: if-else
          targetType: llm
      - id: 'e_strict_aggregator'
        source: 'node_llm_strict'
        target: 'node_aggregator'
        sourceHandle: 'source'
        targetHandle: 'target'
        type: custom
        data:
          sourceType: llm
          targetType: variable-aggregator
      - id: 'e_fast_aggregator'
        source: 'node_llm_fast'
        target: 'node_aggregator'
        sourceHandle: 'source'
        targetHandle: 'target'
        type: custom
        data:
          sourceType: llm
          targetType: variable-aggregator
      - id: 'e_aggregator_code'
        source: 'node_aggregator'
        target: 'node_code_stats'
        sourceHandle: 'source'
        targetHandle: 'target'
        type: custom
        data:
          sourceType: variable-aggregator
          targetType: code
      - id: 'e_code_end'
        source: 'node_code_stats'
        target: 'node_end'
        sourceHandle: 'source'
        targetHandle: 'target'
        type: custom
        data:
          sourceType: code
          targetType: end

  features:
    file_upload:
      enabled: true
      allowed_file_types: [document]
      allowed_file_extensions: [pdf, docx, txt]
      allowed_file_upload_methods: [local_file]
      number_limits: 3
    retriever_resource:
      enabled: true
    speech_to_text:
      enabled: false
    text_to_speech:
      enabled: false

  environment_variables:
    - id: 'env_sys'
      name: 'AUDIT_PIPELINE_VER'
      value_type: string
      value: '2026.09.PROD'
      description: '生产发布流水线标识'

  conversation_variables: []
```

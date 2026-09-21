import type { FormSchema } from '@mg/worker-flow-core/domain/form-schema'
import type { NodeKind, SourceHandle } from '@mg/worker-flow-core/domain/node-rules'
import type { NodeIssue } from '@mg/worker-flow-core/domain/validation/types'
import type { BlockEnum, BlockGroup } from '@mg/worker-flow-core/types/workflow'
import type {
  AppMode,
  InputVar,
  NodeByType,
  NodeDataPatch,
  Var,
} from '@mg/worker-flow-core/types/workflow'

export type { NodeKind, SourceHandle } from '@mg/worker-flow-core/domain/node-rules'
export type { NodeIssue }
export type { BlockGroup } from '@mg/worker-flow-core/types/workflow'
export { BLOCK_GROUP_ORDER, BLOCK_GROUP_TITLE } from '@mg/worker-flow-core/types/workflow'

export type BlockMeta = {
  type: BlockEnum
  title: string
  description: string
  group: BlockGroup
  isStart?: boolean
  isSingleton?: boolean
  isEnd?: boolean
}

export type NodePreview =
  | { kind: 'chips'; items: string[]; empty: string }
  | { kind: 'text'; text: string }
  | { kind: 'none' }

/**
 * Lucide 导出名（无 `Icon` 后缀）。组件映射在 `block-icons.ts`，定义层不 import `@lucide/vue`。
 * 新增名字必须同时写入本联合与那张表，否则 `satisfies Record<BlockLucideIcon, …>` 会红。
 */
export type BlockLucideIcon =
  | 'ArrowRightLeft'
  | 'BookOpen'
  | 'Bot'
  | 'Circle'
  | 'Clock'
  | 'Code'
  | 'Combine'
  | 'Database'
  | 'Diamond'
  | 'FileInput'
  | 'FileText'
  | 'Globe'
  | 'Library'
  | 'House'
  | 'Keyboard'
  | 'ListFilter'
  | 'ListTree'
  | 'MessageSquare'
  | 'Plug'
  | 'RefreshCw'
  | 'Repeat'
  | 'ScanText'
  | 'Sparkles'
  | 'Square'
  | 'Users'
  | 'Webhook'
  | 'Wrench'

/** 展示信息。与「规则」分开，因为改文案和改连线行为的风险完全不同。 */
export type NodeMeta = {
  title: string
  description: string
  color: string
  group: BlockGroup
  icon?: BlockLucideIcon
  hint?: string
}

/** 放置与连线规则。原先 11 个 flag 平铺在定义顶层，与文案字段混在一起。 */
export type NodeRuleFlags = {
  isStart?: boolean
  /** 图入口（Trigger / DataSource）。不要标 isStart，否则会撞上「至多一个开始」。 */
  isEntry?: boolean
  /**
   * 语义上的终点：不能作为前驱、也不能插在连线中间。
   *
   * 与 `noOutgoing` 正交——`End` 两者都有（无出边）；`Answer` 只有 `isEnd`
   * （对话还可以从回复继续连出去）。源点句柄是否渲染看 `noOutgoing`，不要看本标记。
   */
  isEnd?: boolean
  isSingleton?: boolean
  protected?: boolean
  inPalette?: boolean
  nextable?: boolean
  inner?: boolean
  noIncoming?: boolean
  noOutgoing?: boolean
  workflowOnly?: boolean
  chatOnly?: boolean
  prevAs?: BlockEnum
}

/**
 * 单个节点类型的完整定义。
 *
 * 相对旧的 `NodePlugin`，这里的回调入参由 `type` 推导：`NodeDefinition<'llm'>` 的
 * `preview` 收到的是 `NodeByType['llm']`，读 IfElse 的 `cases` 会编译失败。旧契约
 * 统一收 `AnyNodePatch`（全字段并集），任何节点的回调都能读任何节点的字段。
 *
 * `order` 把 palette 顺序从「数组字面量位置」变成显式数据，重命名或移动文件不再
 * 影响顺序。注册表要求 order 唯一，见 `createNodeRegistry`。
 *
 * `kind` 决定画布外壳（见 `src/ui/shells/`）。注册表本身不 import 壳组件——那会
 * 让 node 环境的逻辑测试加载 `.vue`。外壳由 `shellFor(type)` 按 kind 映射。
 */
export type NodeDefinition<K extends BlockEnum> = {
  type: K
  order: number
  kind: NodeKind
  meta: NodeMeta
  rules?: NodeRuleFlags
  defaults?: () => NodeDataPatch<K>
  outputVars?: (data: NodeByType[K]) => Var[]
  sysInputVars?: (data: NodeByType[K], appMode: AppMode) => InputVar[]
  sourceHandles?: (data: NodeByType[K]) => SourceHandle[]
  preview?: (data: NodeByType[K]) => NodePreview
  validate?: (data: NodeByType[K]) => NodeIssue[]
  panel?: () => Promise<{ default: unknown }>
  /**
   * 画布 body 组件懒加载，与 `panel` 同形（不 import `.vue`，保住 node 环境逻辑测试）。
   * 未提供时 BaseNode 回落 `preview` 渲染。
   */
  body?: () => Promise<{ default: unknown }>
  /** 仅 schema-only 节点使用；有 `Panel.vue` 的不要挂。 */
  formSchema?: FormSchema
  serialize?: (data: NodeByType[K]) => NodeByType[K]
  deserialize?: (data: NodeByType[K]) => NodeByType[K]
  migrate?: (data: NodeByType[K], fromVersion: string) => NodeByType[K]
  create?: (
    position: { x: number; y: number },
    id: string,
  ) => {
    id: string
    type: K
    position: { x: number; y: number }
    data: NodeDataPatch<K>
  }
}

/**
 * 任意节点的定义。存进 Map 后具体的 K 已不可知，只能退到这个上界。
 *
 * `NodeDefinition` 刻意不给 K 默认值：`NodeDefinition<BlockEnum>` 会把回调入参塌缩成
 * 全节点联合，收窄随之消失。留默认值等于让人不经意就写出塌缩版本，所以要求显式写出，
 * 并把这唯一的合理用法收在这个具名别名里。
 */
export type AnyNodeDefinition = NodeDefinition<BlockEnum>

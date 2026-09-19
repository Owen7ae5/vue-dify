import { load } from 'js-yaml'
import {
  CONTAINER_CHILD_EXTENT,
  CUSTOM_EDGE,
  CUSTOM_ITERATION_START,
  CUSTOM_LOOP_START,
  CUSTOM_NODE,
  CUSTOM_NOTE,
  NODE_HEIGHT,
  NODE_WIDTH,
  normalizeNoteTheme,
} from '@mg/worker-flow-core/constants/workflow'
import {
  containerMembershipForParent,
  edgeContainerFlags,
  nestInside,
} from '@mg/worker-flow-core/domain/container/index'
import { assignStacks, persistLayers } from '@mg/worker-flow-core/domain/canvas/layers'
import { hasRegisteredType, type NodeRules } from '@mg/worker-flow-core/domain/node-rules'
// F3：不兼容节点 / 逻辑的 stamp 与失败策略另立项，对照 Dify 后再改 migrate。
import { migrateDslDocument } from './migrations'
import { omitCanvasNodeData } from './persist-data'
import { AppMode, BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import type {
  CommonNodeType,
  PersistentGraph,
  RawDifyAppDsl,
  Viewport,
  WorkflowDependency,
  WorkflowDocument,
  WorkflowEdge,
  WorkflowFeatures,
  WorkflowNode,
  WorkflowVariable,
} from '@mg/worker-flow-core/types/workflow'
import { isRecord, isUnknownArray } from '@mg/worker-flow-core/utils/guards'

function asViewport(value: unknown): Viewport | undefined {
  if (!isRecord(value)) return undefined
  const { x, y, zoom } = value
  if (typeof x !== 'number' || typeof y !== 'number' || typeof zoom !== 'number') return undefined
  return { x, y, zoom }
}

/**
 * 变量值在 DSL 里应当是标量。对象与数组会被 String() 拼成 "[object Object]" 并作为
 * 变量值持久化，因此这里显式只接受标量，其余一律降级为空串。
 */
function asScalarText(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value)
  }
  return ''
}

function asPosition(value: unknown): { x: number; y: number } {
  if (!isRecord(value)) return { x: 0, y: 0 }
  return {
    x: typeof value.x === 'number' ? value.x : 0,
    y: typeof value.y === 'number' ? value.y : 0,
  }
}

/**
 * 验证并规范化字符串字段，提供默认值
 */
function asString(value: unknown, defaultValue = ''): string {
  return typeof value === 'string' ? value : defaultValue
}

function asParentId(raw: Record<string, unknown>) {
  if (typeof raw.parentId === 'string') return raw.parentId
  if (typeof raw.parentNode === 'string') return raw.parentNode
  return undefined
}

function asSize(value: unknown) {
  return typeof value === 'number' ? value : undefined
}

/** 等价于 `title ?? type ?? '节点'`，但只接受字符串，非字符串一律走兜底。 */
function asNodeTitle(title: unknown, type: unknown): string {
  if (typeof title === 'string') return title
  if (typeof type === 'string') return type
  return '节点'
}

function asUnknownNodeData(record: Record<string, unknown>): CommonNodeType {
  const rawType = typeof record.type === 'string' ? record.type : ''
  const nested = rawType === BlockEnum.Unknown && isRecord(record._raw) ? record._raw : record
  const unknownType =
    rawType === BlockEnum.Unknown && typeof record._unknownType === 'string'
      ? record._unknownType
      : rawType
  return {
    type: BlockEnum.Unknown,
    title: asNodeTitle(record.title, unknownType || rawType || undefined),
    desc: typeof record.desc === 'string' ? record.desc : '',
    selected: false,
    _unknownType: unknownType,
    _raw: { ...nested },
  }
}

function asRegisteredType(value: unknown, rules?: NodeRules): BlockEnum | null {
  if (value === BlockEnum.VariableAssigner) return BlockEnum.VariableAggregator
  return typeof value === 'string' && hasRegisteredType(value, rules) ? (value as BlockEnum) : null
}

/** Dify 便签 / 锚点靠画布 type 识别；`data.type` 经常是空串。 */
function blockFromCanvasType(canvasType: unknown): BlockEnum | null {
  if (canvasType === CUSTOM_NOTE) return BlockEnum.Note
  if (canvasType === CUSTOM_ITERATION_START) return BlockEnum.IterationStart
  if (canvasType === CUSTOM_LOOP_START) return BlockEnum.LoopStart
  return null
}

/**
 * 外部 `data` → 内部 `CommonNodeType`。查的是「有没有本地实现」，不是 BlockEnum 成员表：
 * 手册外的插件 type 降级为 unknown。
 *
 * 走 `hasRegisteredType`（`bindNodeRules`），dsl 不 import `@/nodes`。
 */
function asNodeData(raw: unknown, rules?: NodeRules, canvasType?: unknown): CommonNodeType {
  const record = isRecord(raw) ? raw : {}
  const type = asRegisteredType(record.type, rules) ?? blockFromCanvasType(canvasType)
  if (!type) return asUnknownNodeData(record)
  const data = {
    ...omitCanvasNodeData(record),
    title: asNodeTitle(record.title, type),
    desc: typeof record.desc === 'string' ? record.desc : '',
    type,
    selected: false,
  }
  if (type === BlockEnum.Note) {
    return {
      ...data,
      theme: normalizeNoteTheme(typeof record.theme === 'string' ? record.theme : undefined),
    } as CommonNodeType
  }
  return data as CommonNodeType
}

function asNode(raw: Record<string, unknown>, rules?: NodeRules): WorkflowNode {
  const parentNode = asParentId(raw)
  const data = asNodeData(raw.data, rules, raw.type)
  const unknown = data.type === BlockEnum.Unknown
  const width = unknown ? NODE_WIDTH : asSize(raw.width)
  const height = unknown ? NODE_HEIGHT : asSize(raw.height)
  return {
    id: String(raw.id),
    type: CUSTOM_NODE,
    position: asPosition(raw.position),
    width,
    height,
    parentNode,
    extent: parentNode ? CONTAINER_CHILD_EXTENT : undefined,
    expandParent: parentNode ? false : undefined,
    zIndex: asSize(raw.zIndex),
    style: width && height ? { width: `${width}px`, height: `${height}px` } : undefined,
    data,
  }
}

/** 读入后按 `parentId` 重算隶属旗标。YAML 里的 isInLoop 不可信。 */
function hydrateContainerFlags(nodes: WorkflowNode[], rules?: NodeRules): WorkflowNode[] {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  return nodes.map((node) => {
    const parent = node.parentNode ? byId.get(node.parentNode) : undefined
    const membership = containerMembershipForParent(parent, rules)
    if (!parent || (!membership.isInIteration && !membership.isInLoop)) return node
    return {
      ...nestInside(parent.id, node),
      data: { ...node.data, ...membership },
    }
  })
}

function hydrateEdgeContainerFlags(
  edges: WorkflowEdge[],
  nodes: readonly WorkflowNode[],
): WorkflowEdge[] {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  return edges.map((edge) => {
    const flags = edgeContainerFlags(byId.get(edge.source), byId.get(edge.target))
    if (edge.data.isInIteration === flags.isInIteration && edge.data.isInLoop === flags.isInLoop) {
      return edge
    }
    return {
      ...edge,
      data: { ...edge.data, ...flags },
    }
  })
}

function asEdgeBlockType(value: unknown, rules?: NodeRules): BlockEnum {
  return asRegisteredType(value, rules) ?? BlockEnum.Unknown
}

function asEdge(raw: Record<string, unknown>, rules?: NodeRules): WorkflowEdge {
  const data = isRecord(raw.data) ? raw.data : {}
  return {
    id: String(raw.id),
    type: CUSTOM_EDGE,
    source: String(raw.source),
    target: String(raw.target),
    sourceHandle: typeof raw.sourceHandle === 'string' ? raw.sourceHandle : 'source',
    targetHandle: typeof raw.targetHandle === 'string' ? raw.targetHandle : 'target',
    data: {
      sourceType: asEdgeBlockType(data.sourceType, rules),
      targetType: asEdgeBlockType(data.targetType, rules),
      isInIteration: false,
      isInLoop: false,
    },
  }
}

function asWorkflowVariable(raw: unknown, redactSecrets = false): WorkflowVariable | null {
  if (!isRecord(raw) || typeof raw.name !== 'string' || !raw.name.trim()) return null
  const name = raw.name.trim()
  // 验证 value_type 是否为有效的 VarType
  const validValueTypes: Array<WorkflowVariable['value_type']> = [
    VarType.string,
    VarType.number,
    VarType.boolean,
    VarType.arrayString,
    VarType.arrayNumber,
    VarType.arrayObject,
    VarType.arrayAny,
    VarType.object,
    VarType.any,
    'llm',
    'secret',
  ]
  const rawValueType = typeof raw.value_type === 'string' ? raw.value_type : VarType.string
  const value_type = validValueTypes.includes(rawValueType as WorkflowVariable['value_type'])
    ? (rawValueType as WorkflowVariable['value_type'])
    : VarType.string

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : name,
    name,
    value: redactSecrets && value_type === VarType.secret ? '' : asScalarText(raw.value),
    value_type,
    description: asString(raw.description),
  }
}

/** 用类型守卫过滤 null，避免 `.filter(Boolean) as WorkflowVariable[]` 那种断言。 */
function asVariableList(value: unknown, redactSecrets = false): WorkflowVariable[] {
  if (!isUnknownArray(value)) return []
  return value
    .map((item) => asWorkflowVariable(item, redactSecrets))
    .filter((item): item is WorkflowVariable => item !== null)
}

function asFeatures(value: unknown): WorkflowFeatures {
  return isRecord(value) ? { ...value } : {}
}

function asDependencies(value: unknown): WorkflowDependency[] {
  if (!isUnknownArray(value)) return []
  return value.filter(isRecord).map((item) => ({
    type: typeof item.type === 'string' && item.type ? item.type : undefined,
    plugin_unique_identifier:
      typeof item.plugin_unique_identifier === 'string' && item.plugin_unique_identifier
        ? item.plugin_unique_identifier
        : undefined,
    version: typeof item.version === 'string' && item.version ? item.version : undefined,
    config: isRecord(item.config) ? { ...item.config } : undefined,
  }))
}

/**
 * YAML → 文档。未注册 type 降级 unknown 壳；`assignStacks` 补官方导出缺的 stack。
 * 返回 `PersistentGraph`，上画布前还要 `presentGraph`。
 */
export type ParseDslOptions = {
  redactSecrets?: boolean
}

export function parseDslDocument(
  source: string,
  rules?: NodeRules,
  options?: ParseDslOptions,
): WorkflowDocument {
  const parsed = load(source)
  if (!isRecord(parsed)) {
    throw new Error('DSL 不是有效的 YAML 对象')
  }

  const dsl = migrateDslDocument(parsed) as RawDifyAppDsl
  const graph = dsl.workflow?.graph
  const rawNodes = graph?.nodes
  const rawEdges = graph?.edges
  if (!isUnknownArray(rawNodes) || !isUnknownArray(rawEdges)) {
    throw new Error('DSL 缺少 workflow.graph.nodes / edges')
  }

  const nodes = assignStacks(
    hydrateContainerFlags(
      rawNodes.filter(isRecord).map((node) => asNode(node, rules)),
      rules,
    ),
  )
  const edges = hydrateEdgeContainerFlags(
    rawEdges.filter(isRecord).map((edge) => asEdge(edge, rules)),
    nodes,
  )
  const app = isRecord(dsl.app) ? (dsl.app as Record<string, unknown>) : {}
  const appName = app.name
  // 验证 AppMode
  const validModes = [AppMode.Workflow, AppMode.AdvancedChat]
  const rawMode = app.mode
  const mode =
    typeof rawMode === 'string' && validModes.includes(rawMode as AppMode)
      ? (rawMode as AppMode)
      : AppMode.Workflow

  return {
    graph: persistLayers({
      nodes,
      edges,
      viewport: asViewport(graph?.viewport),
    }),
    name: typeof appName === 'string' ? appName : '未命名工作流',
    mode,
    description: typeof app.description === 'string' ? app.description : undefined,
    icon: typeof app.icon === 'string' ? app.icon : undefined,
    icon_type: typeof app.icon_type === 'string' ? app.icon_type : undefined,
    icon_background: typeof app.icon_background === 'string' ? app.icon_background : undefined,
    use_icon_as_answer_icon:
      typeof app.use_icon_as_answer_icon === 'boolean' ? app.use_icon_as_answer_icon : undefined,
    environmentVariables: asVariableList(
      dsl.workflow?.environment_variables,
      options?.redactSecrets,
    ),
    conversationVariables: asVariableList(dsl.workflow?.conversation_variables),
    features: asFeatures(dsl.workflow?.features),
    dependencies: asDependencies(dsl.dependencies),
  }
}

export function parseDsl(source: string, rules?: NodeRules): PersistentGraph {
  return parseDslDocument(source, rules).graph
}

/**
 * 图 → 官方 Dify YAML。先 `persistLayers`，再剥画布字段。
 * Unknown 节点写出 `_raw` 里的原 type，不要把 `unknown` 写回 DSL 丢掉插件类型。
 */
import { dump } from 'js-yaml'
import {
  CONTAINER_HEIGHT,
  CONTAINER_WIDTH,
  CUSTOM_EDGE,
  CUSTOM_ITERATION_START,
  CUSTOM_LOOP_START,
  CUSTOM_NODE,
  CUSTOM_NOTE,
  DEFAULT_VIEWPORT,
  DSL_VERSION,
  NODE_HEIGHT,
  NODE_WIDTH,
  NOTE_HEIGHT,
  NOTE_WIDTH,
  WORKFLOW_GRAPH_VERSION,
  normalizeNoteTheme,
} from '@mg/worker-flow-core/constants/workflow'
import { persistLayers } from '@mg/worker-flow-core/domain/canvas/layers'
import { edgeContainerFlags } from '@mg/worker-flow-core/domain/container/index'
import { isContainerType } from '@mg/worker-flow-core/domain/node-rules'
import { omitCanvasNodeData } from './persist-data'
import { isNodeType } from '@mg/worker-flow-core/types/node-data'
import { AppMode, BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import type {
  CommonNodeType,
  DifyAppDsl,
  WorkflowDependency,
  WorkflowEdge,
  WorkflowFeatures,
  WorkflowGraph,
  WorkflowNode,
  WorkflowVariable,
} from '@mg/worker-flow-core/types/workflow'

export type SerializeOptions = {
  name?: string
  description?: string
  mode?: AppMode
  icon?: string
  icon_type?: string
  icon_background?: string
  use_icon_as_answer_icon?: boolean
  environmentVariables?: WorkflowVariable[]
  conversationVariables?: WorkflowVariable[]
  features?: WorkflowFeatures
  dependencies?: WorkflowDependency[]
  /** 默认 false：对齐 Dify，secret 明文写出。true 时 env secret 值置空。 */
  redactSecrets?: boolean
}

function maybeRedactVars(vars: WorkflowVariable[] | undefined, redact?: boolean) {
  if (!vars?.length) return vars ?? []
  if (!redact) return vars
  return vars.map((item) => (item.value_type === VarType.secret ? { ...item, value: '' } : item))
}

function toDslNodeData(data: CommonNodeType): Record<string, unknown> {
  if (isNodeType(data, BlockEnum.Unknown)) return { ...data._raw }
  const persisted = omitCanvasNodeData({ ...data })
  if (isNodeType(data, BlockEnum.Note)) {
    persisted.theme = normalizeNoteTheme(
      typeof persisted.theme === 'string' ? persisted.theme : undefined,
    )
  }
  return persisted
}

function exportedBlockType(node: WorkflowNode | undefined, fallback: BlockEnum): string {
  if (node && isNodeType(node.data, BlockEnum.Unknown)) return node.data._unknownType
  if (node) return node.data.type
  return fallback
}

function exportedCanvasType(data: CommonNodeType) {
  if (isNodeType(data, BlockEnum.Note)) return CUSTOM_NOTE
  if (isNodeType(data, BlockEnum.IterationStart)) return CUSTOM_ITERATION_START
  if (isNodeType(data, BlockEnum.LoopStart)) return CUSTOM_LOOP_START
  return CUSTOM_NODE
}

function toDslNode(node: WorkflowNode): Record<string, unknown> {
  const container = isContainerType(node.data.type)
  const note = isNodeType(node.data, BlockEnum.Note)
  return {
    id: node.id,
    type: exportedCanvasType(node.data),
    data: toDslNodeData(node.data),
    position: node.position,
    positionAbsolute: node.position,
    width: node.width ?? (container ? CONTAINER_WIDTH : note ? NOTE_WIDTH : NODE_WIDTH),
    height: node.height ?? (container ? CONTAINER_HEIGHT : note ? NOTE_HEIGHT : NODE_HEIGHT),
    sourcePosition: 'right',
    targetPosition: 'left',
    ...(node.parentNode ? { parentId: node.parentNode } : {}),
    ...(node.zIndex != null ? { zIndex: node.zIndex } : {}),
  }
}

function toDslEdge(
  edge: WorkflowEdge,
  nodes: ReadonlyMap<string, WorkflowNode>,
): Record<string, unknown> {
  return {
    id: edge.id,
    source: edge.source,
    sourceHandle: edge.sourceHandle ?? 'source',
    target: edge.target,
    targetHandle: edge.targetHandle ?? 'target',
    type: CUSTOM_EDGE,
    zIndex: edge.zIndex ?? 0,
    data: {
      sourceType: exportedBlockType(nodes.get(edge.source), edge.data.sourceType),
      targetType: exportedBlockType(nodes.get(edge.target), edge.data.targetType),
      ...edgeContainerFlags(nodes.get(edge.source), nodes.get(edge.target)),
    },
  }
}

/** viewport 随图写出。历史快照不含 viewport，只有导出这条路径带镜头。 */
export function toDsl(graph: WorkflowGraph, options: SerializeOptions = {}): DifyAppDsl {
  const persistent = persistLayers(graph)
  const byId = new Map(persistent.nodes.map((node) => [node.id, node]))
  return {
    version: DSL_VERSION,
    kind: 'app',
    app: {
      name: options.name ?? '未命名工作流',
      mode: options.mode ?? AppMode.Workflow,
      description: options.description ?? '',
      icon: options.icon ?? '🤖',
      icon_type: options.icon_type ?? 'emoji',
      icon_background: options.icon_background ?? '#FFEAD5',
      use_icon_as_answer_icon: options.use_icon_as_answer_icon ?? false,
    },
    workflow: {
      version: WORKFLOW_GRAPH_VERSION,
      graph: {
        nodes: persistent.nodes.map(toDslNode),
        edges: persistent.edges.map((edge) => toDslEdge(edge, byId)),
        viewport: persistent.viewport ?? DEFAULT_VIEWPORT,
      },
      features: options.features ?? {},
      environment_variables: maybeRedactVars(options.environmentVariables, options.redactSecrets),
      conversation_variables: options.conversationVariables ?? [],
    },
    dependencies: options.dependencies ?? [],
  }
}

export function serializeDsl(graph: WorkflowGraph, options: SerializeOptions = {}): string {
  return dump(toDsl(graph, options), {
    noRefs: true,
    lineWidth: 120,
  })
}

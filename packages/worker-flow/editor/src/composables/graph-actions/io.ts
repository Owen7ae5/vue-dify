/**
 * 导入导出 / 剪贴板。YAML 读写走 `currentGraph()`（持久态），粘贴算图走 `liveGraph()`
 * 再 `apply`。换文档的历史栈重播种由 `hydrateGraph` 统一收口。
 */
import saveAs from 'file-saver'
import { toRaw } from 'vue'
import { allowsGraphEdit } from '@mg/worker-flow-core/domain/chrome'
import { HistoryEvent } from '@mg/worker-flow-core/domain/history'
import {
  copyNodes,
  createStartGraph,
  parseClipboard,
  pasteNodes,
  stringifyClipboard,
} from '@mg/worker-flow-core/domain/graph'
import { parseDslDocument, serializeDsl } from '@mg/worker-flow-dsl'
import { AppMode } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowGraph } from '@mg/worker-flow-core/types/workflow'
import { createNodeId } from '@mg/worker-flow-core/utils/id'
import type { GraphSession } from './session'

export function createIoActions(session: GraphSession) {
  const {
    canvas,
    ui,
    meta,
    liveGraph,
    currentGraph,
    apply,
    hydrateGraph,
    copyTargetIds,
    rules,
    report,
    redactSecrets,
  } = session

  function writeClipboard(clip: WorkflowGraph) {
    const rawClip = toRaw(clip)
    ui.setClipboard(rawClip)
    const text = stringifyClipboard(rawClip)
    try {
      // DOM lib 把 clipboard 声明为必有，但 http 与 node 测试里 navigator / clipboard
      // 都可以缺；缺了就只保留内存剪贴板。
      void navigator.clipboard.writeText(text).catch(() => undefined)
    } catch {
      // 无系统剪贴板
    }
  }

  async function readClipboard() {
    try {
      const text = await navigator.clipboard.readText()
      const clip = parseClipboard(text)
      if (clip) ui.setClipboard(clip)
      return clip ?? ui.clipboard
    } catch {
      return ui.clipboard
    }
  }

  async function pasteAt(position: { x: number; y: number }) {
    if (!allowsGraphEdit(ui.capabilities)) return
    const clip = await readClipboard()
    if (!clip?.nodes.length) return
    const result = pasteNodes(liveGraph(), clip, createNodeId, position)
    if (!result.nodeIds.length) return
    apply(result.graph, result.nodeIds[0] ?? null, true, {
      event: HistoryEvent.NodePaste,
    })
  }

  function exportYaml() {
    return serializeDsl(currentGraph(), {
      name: meta.appName,
      description: meta.appDescription,
      icon: meta.appIcon,
      icon_type: meta.appIconType,
      icon_background: meta.appIconBackground,
      use_icon_as_answer_icon: meta.useIconAsAnswerIcon,
      mode: meta.appMode,
      environmentVariables: meta.environmentVariables,
      conversationVariables: meta.conversationVariables,
      features: meta.features,
      dependencies: meta.dependencies,
      redactSecrets,
    })
  }

  function exportFile() {
    const blob = new Blob([exportYaml()], { type: 'text/yaml;charset=utf-8' })
    saveAs(blob, `${meta.appName || 'workflow'}.yml`)
  }

  /** 拷贝读持久图，避免把 `LAYER_LIFT` 写进系统剪贴板。 */
  function copySelected() {
    const clip = copyNodes(currentGraph(), copyTargetIds())
    if (clip) writeClipboard(clip)
  }

  function copyNode(id: string) {
    const clip = copyNodes(currentGraph(), [id])
    if (clip) writeClipboard(clip)
  }

  async function paste() {
    if (!allowsGraphEdit(ui.capabilities)) return
    const clip = await readClipboard()
    if (!clip?.nodes.length) return
    const result = pasteNodes(liveGraph(), clip, createNodeId, canvas.pointer ?? undefined)
    if (!result.nodeIds.length) return
    apply(result.graph, result.nodeIds[0] ?? null, true, {
      event: HistoryEvent.NodePaste,
    })
  }

  function duplicateSelected(atPointer = false) {
    if (!allowsGraphEdit(ui.capabilities)) return
    const clip = copyNodes(currentGraph(), copyTargetIds())
    if (!clip) return
    const origin = atPointer ? (canvas.pointer ?? undefined) : undefined
    const result = pasteNodes(liveGraph(), clip, createNodeId, origin)
    if (!result.nodeIds.length) return
    apply(result.graph, result.nodeIds[0] ?? null, true, {
      event: HistoryEvent.NodePaste,
    })
  }

  /** 整份替换。hydrate 会重播种历史，viewport 随 DSL 灌入，不残留上一份镜头。 */
  function importYaml(source: string) {
    try {
      const doc = parseDslDocument(source, rules, { redactSecrets })
      hydrateGraph(doc.graph, {
        name: doc.name,
        description: doc.description,
        icon: doc.icon,
        icon_type: doc.icon_type,
        icon_background: doc.icon_background,
        use_icon_as_answer_icon: doc.use_icon_as_answer_icon,
        mode: doc.mode,
        environmentVariables: doc.environmentVariables,
        conversationVariables: doc.conversationVariables,
        features: doc.features,
        dependencies: doc.dependencies,
      })
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : '导入失败'
      ui.flashNotice(message)
      report?.({ kind: 'error', name: 'importYaml', message, error })
      return false
    }
  }

  function resetToStart() {
    hydrateGraph(createStartGraph(createNodeId()), {
      name: '未命名工作流',
      mode: AppMode.Workflow,
      environmentVariables: [],
      conversationVariables: [],
      features: {},
      dependencies: [],
    })
  }

  return {
    copySelected,
    copyNode,
    paste,
    pasteAt,
    duplicateSelected,
    exportFile,
    importYaml,
    exportYaml,
    resetToStart,
  }
}

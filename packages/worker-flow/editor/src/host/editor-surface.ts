/**
 * WorkflowEditor 对外契约登记处。
 *
 * - props / emits / slots：声明式扩展点（第一期可空）
 * - Expose：类型占位，与分域 hook 同构；第一期不挂 defineExpose
 * - 命令式能力走分域 hook（dsl / imageExport / theme…），勿打成万能厨房水槽
 */
import type { Ref } from 'vue'
import type { ExportScope, ImageFormat } from '@mg/worker-flow-core/domain/canvas'
import type { EditorMode } from '@mg/worker-flow-core/types/workflow'
import type { AppMode } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowOptionHost } from '@mg/worker-flow-nodes'

/** 声明式配置：进组件，改编辑器行为/外观开关 */
export type WorkflowEditorProps = {
  /** 默认 edit；preview 走能力预设（平移缩放 + 单选） */
  mode?: EditorMode
  /**
   * 本编辑器树的宿主能力（模型/工具/知识库名单等）。
   * 按实例注入；多编辑器勿在 `app.provide` 挂一份共用。
   */
  host?: WorkflowOptionHost
}

/** 编辑器 → 宿主通知（不要把命令塞进 emit） */
export type WorkflowEditorEmits = {
  ready: []
}

/**
 * 插入点：宿主往「编辑器内部布局」塞 UI。
 * 页面级 header 不走 slot（兄弟拼装）；slot 只留给画布内叠加层。
 */
export type WorkflowEditorSlots = Record<string, never>

export type WorkflowMetaApi = {
  appName: Readonly<Ref<string>>
  setAppName: (name: string) => void
  appMode: Readonly<Ref<AppMode>>
  setAppMode: (mode: AppMode) => void
}

export type WorkflowEditorModeApi = {
  mode: Readonly<Ref<EditorMode>>
  setMode: (mode: EditorMode) => void
}

export type WorkflowDslApi = {
  importDsl(source: string): boolean
  exportDsl(): string
  downloadDsl(filename?: string): void
}

export type ExportImageOptions = {
  format: ImageFormat
  scope: ExportScope
  /** 默认 true：走 file-saver；false 只返回 Blob */
  download?: boolean
}

export type WorkflowImageExportApi = {
  exportImage: (options: ExportImageOptions) => Promise<Blob>
  exportingImage: Readonly<Ref<boolean>>
}

/**
 * expose 占位：若将来 defineExpose，按域挂载，保持与分域 hook 同构。
 * 第一期仅类型导出，运行时不挂。
 */
export type WorkflowEditorExpose = {
  meta?: WorkflowMetaApi
  editorMode?: WorkflowEditorModeApi
  dsl?: WorkflowDslApi
  imageExport?: WorkflowImageExportApi
}

import { EditorMode } from '@mg/worker-flow-core/types/workflow'
import type { EditorMode as EditorModeType } from '@mg/worker-flow-core/types/workflow'

/**
 * 由 EditorMode 展开的交互能力。UI / Vue Flow / 热键 / 改图命令读同一份，
 * 改预览默认或加新 mode 只改 PRESETS。
 */
export type EditorCapabilities = {
  panZoom: boolean
  singleSelect: boolean
  multiSelect: boolean
  nodesDraggable: boolean
  nodesConnectable: boolean
  contextMenus: boolean
  /** candidate / BlockSelector / 节点壳 Add / 边中点 Add */
  createNodes: boolean
  /** 历史面板 / 撤销重做按钮显隐 */
  historyToolbar: boolean
  /** 历史栈是否可写入、撤销、重做（功能开关，与 UI 可独立） */
  historyRecord: boolean
  operatorAddNode: boolean
  operatorAddNote: boolean
  /** 操作栏「整理布局」 */
  organizeLayout: boolean
  /** 操作栏「更多」（导出图等） */
  operatorMore: boolean
  /** 注释节点可选中 / 就地编辑 / 缩放 */
  noteInteract: boolean
  /** 循环 / 迭代等容器可手动缩放 */
  containerResize: boolean
  /** 指针模式；false 时锁定抓手并隐藏指针切换 */
  pointerMode: boolean
}

const EDIT_CAPS: EditorCapabilities = {
  panZoom: true,
  singleSelect: true,
  multiSelect: true,
  nodesDraggable: true,
  nodesConnectable: true,
  contextMenus: true,
  createNodes: true,
  historyToolbar: true,
  historyRecord: true,
  operatorAddNode: true,
  operatorAddNote: true,
  organizeLayout: true,
  operatorMore: true,
  noteInteract: true,
  containerResize: true,
  pointerMode: true,
}

const PREVIEW_CAPS: EditorCapabilities = {
  panZoom: true,
  singleSelect: true,
  multiSelect: false,
  nodesDraggable: false,
  nodesConnectable: false,
  contextMenus: false,
  createNodes: false,
  historyToolbar: false,
  historyRecord: false,
  operatorAddNode: false,
  operatorAddNote: false,
  organizeLayout: true,
  operatorMore: false,
  noteInteract: false,
  containerResize: false,
  pointerMode: false,
}

export const EDITOR_CAPABILITY_PRESETS: Record<EditorModeType, EditorCapabilities> = {
  [EditorMode.Edit]: EDIT_CAPS,
  [EditorMode.Preview]: PREVIEW_CAPS,
}

export function editorCapabilities(mode: EditorModeType): EditorCapabilities {
  return EDITOR_CAPABILITY_PRESETS[mode]
}

/** 预览下禁改图手势；选中 / 面板写入不走这条（面板本期不管）。 */
export function allowsGraphEdit(caps: EditorCapabilities): boolean {
  return caps.createNodes || caps.nodesDraggable || caps.nodesConnectable
}

/** 流程节点默认宽度（px）。 */
export const NODE_WIDTH = 240
/** 流程节点默认高度（px）。 */
export const NODE_HEIGHT = 90
/** 节点横向对齐/排列时的基础偏移量（px）。 */
export const X_OFFSET = 60
/** 节点纵向对齐/排列时的基础偏移量（px）。 */
export const Y_OFFSET = 39
/** 新建 Start 节点的初始画布坐标。 */
export const START_INITIAL_POSITION = { x: 80, y: 282 }
/** 容器节点默认宽度（px）。 */
export const CONTAINER_WIDTH = 520
/** 容器节点默认高度（px）。 */
export const CONTAINER_HEIGHT = 228
/** 容器节点最小宽度，默认等于普通节点宽度。 */
export const CONTAINER_MIN_WIDTH = NODE_WIDTH
/** 容器节点最小高度（px）。 */
export const CONTAINER_MIN_HEIGHT = 135
/** 容器节点外边框宽度（px）。 */
export const CONTAINER_BORDER = 2
/** 容器节点内容区内边框宽度（px）。 */
export const CONTAINER_BODY_BORDER = 1
/** 容器节点标题/框架厚度（px）。 */
export const CONTAINER_FRAME = 10
/** 容器节点内部各方向内边距。 */
export const CONTAINER_PADDING = {
  top: 48,
  left: CONTAINER_BORDER + CONTAINER_FRAME + CONTAINER_BODY_BORDER,
  right: CONTAINER_BORDER + CONTAINER_FRAME + CONTAINER_BODY_BORDER,
  bottom: CONTAINER_BORDER + CONTAINER_FRAME + CONTAINER_BODY_BORDER,
}
/** 容器标题栏高度，由顶 padding 减去边框与框架厚度得到。 */
export const CONTAINER_HEADER_HEIGHT =
  CONTAINER_PADDING.top - CONTAINER_BORDER - CONTAINER_FRAME - CONTAINER_BODY_BORDER
/** 容器子节点在父容器内的扩展范围，供 Vue Flow parent extent 使用。 */
export const CONTAINER_CHILD_EXTENT = {
  range: 'parent' as const,
  padding: [
    CONTAINER_PADDING.top,
    CONTAINER_PADDING.right,
    CONTAINER_PADDING.bottom,
    CONTAINER_PADDING.left,
  ] as [number, number, number, number],
}
/** 节点锚点/连接点尺寸（px）。 */
export const ANCHOR_SIZE = 44
/** 便签节点顶部色条高度（px）。 */
export const NOTE_STRIPE_HEIGHT = 8
/** 便签内容区顶部内边距（px）。 */
export const NOTE_PAD_TOP = 16
/** 便签内容区左右内边距（px）。 */
export const NOTE_PAD_X = 12
/** 便签内容区底部内边距（px）。 */
export const NOTE_PAD_BOTTOM = 10
/** 便签作者名与正文之间的间距（px）。 */
export const NOTE_AUTHOR_GAP = 8
/** 便签作者名行高（px）。 */
export const NOTE_AUTHOR_LINE_HEIGHT = 16
/** 便签边框宽度（px）。 */
export const NOTE_BORDER_WIDTH = 1
/** 与 `NoteToolbar` 非 compact 态同一套几何，注释默认宽 = 富文本工具栏宽。 */
export const NOTE_TOOL_SIZE = 20
/** 便签工具栏左右内边距（px）。 */
export const NOTE_TOOLBAR_PAD_X = 6
/** 便签工具栏项之间的间隙（px）。 */
export const NOTE_TOOLBAR_GAP = 2
/** 便签工具栏色块尺寸（px）。 */
export const NOTE_SWATCH_SIZE = 18
/** 便签工具栏色块左右外边距（px）。 */
export const NOTE_SWATCH_MARGIN_X = 3
/** 便签工具栏分隔线宽度（px）。 */
export const NOTE_SEP_SIZE = 1
/** 便签工具栏分隔线左右外边距（px）。 */
export const NOTE_SEP_MARGIN_X = 4
/** 便签工具栏字号按钮宽度（px）。 */
export const NOTE_FONT_SIZE_BTN_WIDTH = 64
/** 便签工具栏格式化工具数量。 */
const NOTE_TOOLBAR_FORMAT_TOOLS = 5
/** 便签工具栏分隔线数量。 */
const NOTE_TOOLBAR_SEPS = 3
/** 便签工具栏总项数（颜色 + 分隔线 + 字号 + 格式工具等）。 */
const NOTE_TOOLBAR_ITEMS = 2 + NOTE_TOOLBAR_SEPS + 1 + NOTE_TOOLBAR_FORMAT_TOOLS
/** 便签工具栏内容区总宽度（px），由各工具/色块/按钮/间隙累加得到。 */
const NOTE_TOOLBAR_INNER =
  NOTE_SWATCH_SIZE +
  NOTE_SWATCH_MARGIN_X * 2 +
  (NOTE_SEP_SIZE + NOTE_SEP_MARGIN_X * 2) * NOTE_TOOLBAR_SEPS +
  NOTE_FONT_SIZE_BTN_WIDTH +
  NOTE_TOOL_SIZE * NOTE_TOOLBAR_FORMAT_TOOLS +
  NOTE_TOOL_SIZE +
  NOTE_TOOLBAR_GAP * (NOTE_TOOLBAR_ITEMS - 1)
/** 便签默认宽度（px），由边框、内边距与工具栏内容区总宽计算得出。 */
export const NOTE_WIDTH = NOTE_BORDER_WIDTH * 2 + NOTE_TOOLBAR_PAD_X * 2 + NOTE_TOOLBAR_INNER
/** 便签最小宽度，与默认宽度一致。 */
export const NOTE_MIN_WIDTH = NOTE_WIDTH
/** 便签默认高度（px），由色条高度与节点默认高度相加得到。 */
export const NOTE_HEIGHT = NOTE_STRIPE_HEIGHT + NODE_HEIGHT
/** 便签最小高度，与默认高度一致。 */
export const NOTE_MIN_HEIGHT = NOTE_HEIGHT
/** 便签作者字段占位文案。 */
export const NOTE_AUTHOR = '作者'
/** 节点吸附/对齐阈值（px）。 */
export const SNAP_THRESHOLD = 8
/** 框选触发阈值（px）。 */
export const BOX_SELECT_THRESHOLD = 8
/** 节点拖拽阈值（px）：移动小于此值视为点击，避免手抖吞掉单击。取 6px 是点击命中与轻微拖拽识别的折中；Note 节点点击-拖拽判定也复用此值。 */
export const NODE_DRAG_THRESHOLD = 6

/** 便签主题色板。 */
export const NoteColor = {
  blue: '#296dff',
  cyan: '#06aed4',
  green: '#12b76a',
  yellow: '#f79009',
  pink: '#ee46bc',
  violet: '#7a5af8',
  gray: '#667085',
} as const

/** 便签主题色值类型。 */
export type NoteColor = (typeof NoteColor)[keyof typeof NoteColor]

/** 手册 §32：`blue | cyan | green | yellow | pink | violet`。 */
export const NOTE_THEMES = ['blue', 'cyan', 'green', 'yellow', 'pink', 'violet'] as const

/** 便签主题名到十六进制色值的映射。 */
export const NOTE_THEME_HEX = {
  blue: NoteColor.blue,
  cyan: NoteColor.cyan,
  green: NoteColor.green,
  yellow: NoteColor.yellow,
  pink: NoteColor.pink,
  violet: NoteColor.violet,
} as const

/** Dify 旧稿写 `purple`；本地图还可能带着已下架的 `gray`。 */
export function normalizeNoteTheme(theme: string | undefined) {
  if (theme === 'purple') return 'violet'
  return theme ?? 'blue'
}

/** 将便签主题名转换为十六进制色值；无法识别时回退到蓝色。 */
export function hexFromNoteTheme(theme: string | undefined) {
  const normalized = normalizeNoteTheme(theme)
  if (normalized === 'gray') return NoteColor.gray
  if (normalized in NOTE_THEME_HEX) return NOTE_THEME_HEX[normalized as keyof typeof NOTE_THEME_HEX]
  return NoteColor.blue
}

/** 将十六进制色值转换回便签主题名；无法匹配时回退到 `blue`。 */
export function noteThemeFromHex(hex: string | undefined) {
  const match = (
    Object.entries(NOTE_THEME_HEX) as Array<[keyof typeof NOTE_THEME_HEX, string]>
  ).find(([, value]) => value === hex)
  return match?.[0] ?? 'blue'
}

/** 便签字号枚举。 */
export const NoteFontSize = {
  sm: 'sm',
  md: 'md',
  lg: 'lg',
} as const

/** 便签字号类型。 */
export type NoteFontSize = (typeof NoteFontSize)[keyof typeof NoteFontSize]

/** 便签可选字号列表，供字号下拉框使用。 */
export const NOTE_FONT_SIZES = [
  { key: '12px', label: '小' },
  { key: '14px', label: '中' },
  { key: '16px', label: '大' },
] as const
/**
 * Note 永远压在顶层边和流程节点下面，不参与 Layer 提升。
 * 必须 ≥ 0：Vue Flow 1.48 给 viewport 写了 `overflow:clip`，负 z 会整块被裁掉。
 */
export const NOTE_Z_INDEX = 0
/** 顶层边压过 Note，且低于静息 Start。内部边走容器 role，不读这个常量。 */
export const EDGE_Z_INDEX = 1
/** 流程节点从这层起编，保证静息 Start 也压过 Note 和顶层边。 */
export const PROCESS_Z_BASE = 2
/**顶级组占据3个插槽，因此Vue Flow的嵌套“max（父，子）+1”保持在下一个组下方。*/
export const NODE_Z_STEP = 3
/** 仅用于展示的提升。不会存储在历史记录或DSL中。 */
export const LAYER_LIFT = 1_000_000
/** 普通流程节点的 Vue Flow node type。 */
export const CUSTOM_NODE = 'custom' as const
/** 便签节点的 Vue Flow node type。 */
export const CUSTOM_NOTE = 'custom-note' as const
/** 迭代开始节点的 Vue Flow node type。 */
export const CUSTOM_ITERATION_START = 'custom-iteration-start' as const
/** 循环开始节点的 Vue Flow node type。 */
export const CUSTOM_LOOP_START = 'custom-loop-start' as const
/** 自定义边的 Vue Flow edge type。 */
export const CUSTOM_EDGE = 'custom' as const
/** 当前 DSL 版本号。 */
export const DSL_VERSION = '0.7.0'
/** 工作流图数据版本号。 */
export const WORKFLOW_GRAPH_VERSION = '0.1'
/** 画布默认镜头；DSL 未带 viewport 时也用这个。与官方 Dify 导出一致。 */
export const DEFAULT_VIEWPORT = { x: 0, y: 0, zoom: 0.7 } as const

/** 条件分支支持的比较运算符列表。 */
export const COMPARISON_OPERATORS = [
  'contains',
  'not contains',
  'start with',
  'end with',
  'is',
  'is not',
  'empty',
  'not empty',
  '=',
  '≠',
  '>',
  '<',
  '≥',
  '≤',
  'is null',
  'is not null',
  'in',
  'not in',
  'all of',
  'exists',
  'not exists',
  'before',
  'after',
] as const

/** 工作流默认系统变量列表。 */
export const SYS_VARS = [
  { variable: 'query', type: 'string' as const },
  { variable: 'files', type: 'array[file]' as const },
  { variable: 'user_id', type: 'string' as const },
  { variable: 'app_id', type: 'string' as const },
  { variable: 'workflow_id', type: 'string' as const },
  { variable: 'workflow_run_id', type: 'string' as const },
  { variable: 'timestamp', type: 'number' as const },
] as const

/** 对话流（Chatflow）专用系统变量列表。 */
export const CHAT_SYS_VARS = [
  { variable: 'conversation_id', type: 'string' as const },
  { variable: 'dialogue_count', type: 'number' as const },
] as const

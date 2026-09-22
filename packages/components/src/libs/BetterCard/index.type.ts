import type { CSSProperties } from 'vue'

/** 分段样式部分 */
export type BetterCardSegmentedPart = boolean | 'soft'

/** 分段样式 */
export type BetterCardSegmented = {
  content?: BetterCardSegmentedPart
  footer?: BetterCardSegmentedPart
  action?: BetterCardSegmentedPart
}

/** 尺寸 */
export type BetterCardSize = 'small' | 'medium' | 'large'
/**折叠区域 */
export type BetterCardTriggerArea = 'main' | 'arrow' | 'extra'
/** 卡片属性 */
export type BetterCardProps = {
  /** 卡片标题 */
  title?: string
  /** 是否显示外边框 */
  bordered?: boolean
  /**
   * 分段样式，参考 Naive UI Card
   * - true：content / footer / action 均分段
   * - 对象：{ content: true | 'soft', footer: true | 'soft', action: true | 'soft' }
   */
  segmented?: boolean | BetterCardSegmented
  /** 尺寸 */
  size?: BetterCardSize
  /** 卡片阴影显示时机
   * - hover：鼠标悬浮时显示
   * - always：始终显示
   * - never：不显示
   * @default never
   */
  shadow?: 'hover' | 'always' | 'never'
  /** 是否可关闭 */
  closable?: boolean
  /** 嵌入式背景 */
  embedded?: boolean
  /** 内容区是否可滚动（固定 header / footer） */
  contentScrollable?: boolean
  headerStyle?: CSSProperties | string
  contentStyle?: CSSProperties | string
  footerStyle?: CSSProperties | string
  actionStyle?: CSSProperties | string
  /** 是否可折叠 */
  collapsible?: boolean
  /** 折叠状态，支持 v-model:collapsed */
  collapsed?: boolean
  /** 默认折叠状态（非受控） */
  defaultCollapsed?: boolean
  /**
   * 折叠触发区域。不在此列表中的区域点击不会展开/收起。
   * - main：标题 / header 主体
   * - arrow：折叠箭头
   * - extra：header-extra（含关闭按钮所在区域）
   * @default ['main', 'arrow', 'extra']
   */
  triggerArea?: BetterCardTriggerArea[]
}

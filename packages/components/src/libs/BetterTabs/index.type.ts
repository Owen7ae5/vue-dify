import type { CSSProperties } from 'vue'

export type BetterTabsMode = 'line' | 'tag'

export type BetterTabsSize = 'small' | 'medium' | 'large'

/** 对齐 Element Plus 五种主题色 */
export type BetterTabsType = 'primary' | 'success' | 'info' | 'warning' | 'danger'

export type BetterTabName = string | number

export type BetterTabsTrigger = 'click' | 'hover'

export type BetterTabsJustifyContent =
  'start' | 'center' | 'end' | 'space-between' | 'space-around' | 'space-evenly'

export type BetterTabsProps = {
  /** 当前选中项，支持 v-model */
  modelValue?: BetterTabName
  /** 非受控默认值 */
  defaultValue?: BetterTabName
  /**
   * 皮肤
   * - line：选中下划线
   * - tag：选中项胶囊底
   */
  mode?: BetterTabsMode
  /** 是否显示底部分割线，默认关闭 */
  border?: boolean
  /** 尺寸，对齐 Element Plus 字号阶梯 */
  size?: BetterTabsSize
  /**
   * tag 模式主题色，默认 primary，仅 mode="tag" 生效
   * Tab 上的 type 优先
   */
  type?: BetterTabsType
  /**
   * tag 模式自定义色，优先于 type，仅 mode="tag" 生效
   * Tab 上的 color 优先，支持任意 CSS 色值
   */
  color?: string
  /** 导航区 flex justify-content */
  justifyContent?: BetterTabsJustifyContent
  /** 激活方式 */
  trigger?: BetterTabsTrigger
  /** 每个页签的 class */
  tabClass?: string
  /** 每个页签的 style */
  tabStyle?: CSSProperties | string
  /** 溢出时是否显示左右滚动按钮 */
  showScrollButton?: boolean
  /** 切换前钩子，返回 false 则取消 */
  beforeLeave?: (
    activeName: BetterTabName,
    oldActiveName: BetterTabName | undefined,
  ) => boolean | Promise<boolean>
}

export type BetterTabsEmits = {
  change: [name: BetterTabName]
}

export type BetterTabProps = {
  /** 选中值 */
  name: BetterTabName
  /** 无默认插槽时的文案 */
  label?: string
  disabled?: boolean
  /** tag 模式主题色，覆盖 BetterTabs.type，仅 mode="tag" 生效 */
  type?: BetterTabsType
  /** 自定义颜色，优先于 type，仅 mode="tag" 生效，支持任意 CSS 色值 */
  color?: string
}

export type BetterTabSlotProps = {
  active: boolean
}

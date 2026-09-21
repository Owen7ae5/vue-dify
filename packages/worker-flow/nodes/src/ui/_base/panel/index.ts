/**
 * 节点属性面板套件（对应上游 Dify `_base/components`）：
 * 壳 + 字段行/分隔/类型选择器 + variable/ 变量控件族。
 * 外部只从这里取，不深挖内部 .vue 路径。
 */
export { default as PanelShell } from './PanelShell.vue'
export { default as PanelField } from './PanelField.vue'
export { default as PanelTypeSelector } from './PanelTypeSelector.vue'
export { default as EditorFrame } from './EditorFrame.vue'
export { default as PanelVarList } from './variable/PanelVarList.vue'
export { default as PanelOutputVarList } from './variable/PanelOutputVarList.vue'
export { default as PanelInputVarList } from './variable/PanelInputVarList.vue'
export { default as PanelInputVarItem } from './variable/PanelInputVarItem.vue'
export { default as PanelInputVarDialog } from './variable/PanelInputVarDialog.vue'
export type { PanelTypeOption } from './types'

---
description: Use Element Plus for controls; no Tailwind or shadcn-vue
globs: src/components/**/*.vue
alwaysApply: true
---

# UI kit 用 Element Plus

控件从 `element-plus` 显式按需 import。组件样式由 `unplugin-element-plus` 注入，不要在 `main.ts` 手写 `style/css` 清单。暗色只留 `element-plus/theme-chalk/dark/css-vars.css`。不要 `app.use(ElementPlus)`，不要 auto-import，不要再引入 Tailwind / shadcn-vue / reka-ui。

- 按钮 / 输入 / 提示 / 标记 / 分隔：`ElButton` `ElInput` `ElTooltip` `ElBadge` `ElDivider`
- 表单：不要手写原生 `input` / `select` / `textarea` / `label`。文本和数字用 `ElInput`，下拉 `ElSelect`，勾选 `ElCheckbox`，选文件 `ElUpload`（`:auto-upload="false"`）。节点配置和环境变量用 `ElForm`（`label-position="top"`）+ `ElFormItem` + CSS Grid（`1fr`）
- 坐标浮层（菜单、节点选择器、历史、检查清单、链接编辑）：`ElPopover`（默认插槽放内容，有触发器用 `#reference`）。可见性用 `popoverVisible()`，不要只绑 `@update:visible`。悬停短提示才用 `ElTooltip`。
- 注释色板 / 字号：工具栏按钮下的绝对定位面板，不传送、不用 `ElPopover` / `ElDropdown`。
- 右侧侧栏（节点配置、环境变量槽）：`ElSplitter` / `ElSplitterPanel`（ADR-0042）。节点栏可拖（像素宽，ADR-0044），Chrome 槽固定宽、`resizable=false`。栏不在时不要挂对应 pane
- 检查清单仍用 `ElPopover`
- 画布工具条：`ElCard`
- 没有对位的布局和皮肤：scoped SCSS + 现有 `--wf-*` / `.wf-theme` token
- class 用经典 BEM（`block__element--modifier`），一个 SFC 只用自己的 block。不要把父 block 的 `__element` 写进子模板。`:deep` 只打第三方（`el-*`、`vue-flow__*`）和子组件 **block 根**。视觉重复只允许 mixin 在各自 block 下展开（`panel-fields` / `menu-fields` / `node-chrome`）。不要改 `el-*` / `vue-flow__*` / `nodrag` `nopan` `nowheel` / `wf-layer-popper` / token。详规见 `docs/superpowers/specs/2026-09-10-bem-class-naming-design.md`。
- 换肤：只改 `src/styles.css` 的 `.wf-theme` / `.wf-theme.dark`（含 `--el-color-primary` 映射）；宿主传 `:theme` / `setTheme`，不靠 `:root`
- 图标继续 `@lucide/vue`

```vue
<!-- BAD -->
import { Button } from '@/components/ui/button' app.use(ElementPlus)

<!-- GOOD -->
import { ElButton } from 'element-plus'
```

---
description: UI 组件优先用 Element Plus；禁 Tailwind/shadcn-vue
globs: **/*.{ts,vue}
alwaysApply: true
---

# UI 组件优先用 Element Plus

写任何 UI 控件（按钮、输入、下拉、浮层、分栏、卡片……）**先找 Element Plus 对位组件**，从 `element-plus` 显式按需 import。只有 EP 没有对位时才用 scoped SCSS + `--wf-*` token 手写。

禁止项：

- 不手写原生 `<input>` `<select>` `<textarea>` `<label>` `<button>`——一律用对应 `El*` 组件
- 不 `app.use(ElementPlus)` 全局注册，不引 auto-import 插件
- 不引入 Tailwind / shadcn-vue / reka-ui
- 图标统一 `@lucide/vue`，不手写 svg

样式入口已固定在 `apps/playground/src/main.ts`（`element-plus/dist/index.css` + `theme-chalk/dark/css-vars.css` + `./element.scss` 覆盖层），不要改入口、不要再加注入插件。

## 控件对照

| 需求                                                        | 用                                                                   |
| ----------------------------------------------------------- | -------------------------------------------------------------------- |
| 按钮 / 输入 / 数字 / 多行文本                               | `ElButton` `ElInput`（`type="textarea"`）`ElInputNumber`             |
| 下拉 / 勾选 / 开关                                          | `ElSelect` `ElCheckbox` `ElSwitch`                                   |
| 悬停提示 / 标记 / 分隔                                      | `ElTooltip` `ElBadge` `ElDivider`                                    |
| 选文件                                                      | `ElUpload`（`:auto-upload="false"`）                                 |
| 坐标浮层（菜单、节点选择器、历史、检查清单、变量/链接编辑） | `ElPopover`                                                          |
| 右侧分栏（节点配置、环境变量槽）                            | `ElSplitter` / `ElSplitterPanel`                                     |
| 画布工具条                                                  | `ElCard`                                                             |
| 节点配置 / 环境变量表单                                     | `ElForm`（`label-position="top"`）+ `ElFormItem` + CSS Grid（`1fr`） |

## 浮层约定

- `ElPopover`：默认插槽放内容，有触发器用 `#reference`
- 可见性走 `popoverVisible()` helper（`nodes/src/ui/surface/ep.ts`），不要只绑 `@update:visible`
- 悬停短提示才用 `ElTooltip`；浮层面板一律 `ElPopover`
- 例外：注释色板 / 字号面板是工具栏按钮下的绝对定位面板，不传送、不用 `ElPopover` / `ElDropdown`

## 侧栏

`ElSplitter` / `ElSplitterPanel`：节点配置栏可拖（像素宽），Chrome 固定槽 `resizable=false`。栏不存在时不要挂对应 pane。

## 样式与 class

- scoped SCSS + `--wf-*` token；class 用经典 BEM（`block__element--modifier`），一个 SFC 只用自己的 block，不把父 block 的 `__element` 写进子模板
- `:deep` 只打第三方（`el-*`、`vue-flow__*`）和子组件 block 根；不改 `el-*` / `vue-flow__*` / `nodrag` `nopan` `nowheel` / `wf-layer-popper` / token
- 视觉重复只允许 mixin 在各自 block 下展开（`panel-fields` / `menu-fields` / `node-chrome`）
- 换肤只改 `.wf-theme` / `.wf-theme.dark`（含 `--el-color-primary` 映射），宿主传 `:theme` / `setTheme`，不靠 `:root`

```vue
<!-- BAD -->
import { Button } from '@/components/ui/button' app.use(ElementPlus)
<input v-model="name" />

<!-- GOOD -->
import { ElButton, ElInput } from 'element-plus'
<ElInput v-model="name" />
```

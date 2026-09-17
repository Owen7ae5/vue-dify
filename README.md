# Dify Workflow (Vue Flow)

用 Vue 3 + Vue Flow 复刻 Dify 工作流编辑器：可视化画布、24 种节点类型、Dify DSL 的导入导出。

## 在主应用里接入编辑器

完整步骤（迁到其他仓库、peer、Vite 别名、YAML 对接、接口枚举）见 [INTEGRATION.md](INTEGRATION.md)。

主应用只依赖 `@mg/worker-flow-editor`。在编辑器树 provide stores（含 theme），再挂编辑器；多实例各自 provide，host 按树注入：

```ts
import { createApp } from 'vue'
import { WorkflowEditor, applyTheme, resolveInitialTheme, provideEditorStores } from '@mg/worker-flow-editor'
import '@mg/worker-flow-editor/style.css'
import '@mg/worker-flow-editor/styles/index.scss'

applyTheme(resolveInitialTheme())
createApp(App).mount('#app')
// App.vue setup：只 provideEditorStores()；分域 hook 放到子组件（不能同 setup inject）
// 多编辑器：每个外壳各自 provideEditorStores()；host 用 :host 或 provideWorkflowHost
```

页面顶栏由宿主自写（分域 hook，见 [INTEGRATION.md](INTEGRATION.md)）。本仓库 playground（`apps/playground`）自带参考顶栏。

## 快速开始

本项目锁定 pnpm，Node 版本见 `.nvmrc`。

```bash
nvm use          # 或自行确保 Node 版本满足 package.json 的 engines
pnpm install
pnpm dev
```

## 常用命令

| 命令                 | 作用                                      |
| -------------------- | ----------------------------------------- |
| `pnpm dev`           | 开发服务器                                |
| `pnpm build`         | 类型检查 + 生产构建                       |
| `pnpm verify`        | 提交前全量校验：格式 + lint + 类型 + 测试 |
| `pnpm test`          | 全部测试                                  |
| `pnpm test:coverage` | 带覆盖率门禁                              |
| `pnpm size:build`    | 构建并检查首屏体积预算                    |

## 当前规模

| 项                     | 数量    |
| ---------------------- | ------- |
| 五包源文件（不含测试） | 335     |
| Vue 组件               | 89      |
| 节点类型 / 节点面板    | 32 / 20 |
| 测试文件               | 79      |

源码在 `packages/worker-flow/{core,dsl,forms,nodes,editor}`。五个包目前都是 `private`，`exports` 指向源码，接入方式见 [INTEGRATION.md](INTEGRATION.md)。

## 技术栈

Vue 3.5（`<script setup>` + TypeScript）、Vue Flow 1.48 作为画布、provide/inject（`useContext`）作为状态层、Lexical 用于注释节点的富文本、js-yaml 处理 DSL、Vite 8（Rolldown）构建、Vitest 4 测试。UI 用 Element Plus 按需引入。

## 架构

依赖方向是 `editor → nodes → {core, forms}`，`dsl → core`。`core/src/domain/` 是零框架依赖的纯函数层，这条约束由 ESLint 规则与架构守卫测试双重强制。

```
packages/worker-flow/
  core/      图编辑、校验、变量、历史（零 Vue）
  dsl/       Dify YAML
  forms/     通用表单字段
  nodes/     注册表、Panel、画布外壳、注释 Lexical
  editor/    stores、画布壳（原 canvas 包已并入）、chrome、对外入口
```

分层细节以 `tests/architecture.test.ts` 为准。

## 文档

| 文档                             | 内容                                        |
| -------------------------------- | ------------------------------------------- |
| [CONTEXT.md](CONTEXT.md)         | 领域词汇：包、Graph / Insert、Node registry |
| [INTEGRATION.md](INTEGRATION.md) | 接入步骤、别名、YAML、宿主枚举契约          |

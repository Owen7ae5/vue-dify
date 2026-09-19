# @mg/worker-flow

用 Vue 3 + Vue Flow 复刻 [Dify](https://github.com/langgenius/dify) 工作流**编辑器**：可视化画布、32 种节点、Dify DSL（信封 `0.7.0`）导入导出。

本仓库只做编辑态。不包含工作流运行时、试运行、发布、权限或业务后端。保存 / 运行走宿主自己的 API；编辑器只认 YAML。

业务应用只依赖 `@mg/worker-flow-editor`。完整接入见 [docs/INTEGRATION.md](docs/INTEGRATION.md)，领域词见 [docs/CONTEXT.md](docs/CONTEXT.md)。

## 现状

五个包都是 `private`，`exports` 指向源码（`.ts` / `.vue`）。**还不能** `npm install @mg/worker-flow-editor` 即用。接入方式是把整棵 `packages/worker-flow/` 放进业务仓的 workspaces（可用 `pnpm extract` 抽干净副本）。不做独立 lib 构建 / semver 发布。

`apps/playground` 是最小接入样例，也是本仓库的开发入口。

## 能做什么

- 画布编辑：选中、连线、插入、对齐、撤销重做、快捷键、浅色 / 深色
- 两种文档模式：Workflow / Chatflow（`AppMode`）；编辑 / 预览（`EditorMode`）
- 32 种本地节点（schema + DSL 往返）；其中 20 种有自定义 `Panel.vue`，其余走 schema 面板；`note` 就地 Lexical 编辑
- 未注册 type 降为 `unknown` + `_raw`，导出写回原 type，不把 `"unknown"` 写进 DSL
- Dify YAML 导入 / 导出 / 下载；画布截图（snapdom，非整图走 DSL）
- 图校验与 Issues 清单；环境变量 / 会话变量
- 多编辑器实例隔离：每棵树各自 `provide` stores 与 `WorkflowHost`，不用 Pinia

模型、工具、知识库等名单由宿主注入（`WorkflowHost`）。图上只存选中值，名单不进 DSL。未注入时对应面板退化为手输。

## 不在范围内

| 不做                     | 谁做                                           |
| ------------------------ | ---------------------------------------------- |
| 节点执行 / 试运行 / 队列 | 宿主后端                                       |
| 保存、发布、权限、多租户 | 宿主 API                                       |
| 插件安装、缺依赖运行态   | 计划见 [F3](docs/F3-节点兼容计划.md)，尚未开工 |
| 独立 npm 包发布          | 未做                                           |

## 仓库结构

```
apps/playground/              开发与接入样例（顶栏由宿主自写）
packages/worker-flow/
  core/                       图编辑、校验、变量、历史、布局（零 Vue）
  dsl/                        Dify YAML 解析 / 序列化 / 迁移
  forms/                      通用表单字段与 PanelShell
  nodes/                      节点注册表、侧栏 Panel、画布外壳、注释 Lexical
  editor/                     stores、画布壳、chrome、快捷键、对外入口
docs/                         项目文档
```

依赖方向（禁边由 ESLint `import-x/no-restricted-paths` + `tests/architecture.test.ts` 锁死）：

```
playground → editor → nodes → forms → core
                 ↘ forms ↗
                 ↘ dsl → core
                 ↘ core
```

`nodes` 对 `dsl` 只在测试 harness。原 `canvas` 包已并入 `editor/src/canvas/`，不是独立包。ADR 见 [packages/worker-flow/docs/adr.md](packages/worker-flow/docs/adr.md)。

状态不是 Pinia：`provideEditorStores()` 按编辑器树 provide/inject。多实例各自隔离。改图只走 `apply` / Preview，组件不直写 store。

## 节点

手册 32 种都有本地实现。`kind` 决定画布外壳：`base` / `container` / `anchor` / `note` / `unknown`。

| 分组   | 类型                                                                                                                    |
| ------ | ----------------------------------------------------------------------------------------------------------------------- |
| 触发器 | `start`、`start-placeholder`、`trigger-schedule`、`trigger-webhook`、`trigger-plugin`、`datasource`、`datasource-empty` |
| 模型   | `llm`、`agent`、`agent-v2`、`question-classifier`、`parameter-extractor`                                                |
| 知识   | `knowledge-retrieval`、`knowledge-index`、`document-extractor`                                                          |
| 工具   | `http-request`、`code`、`template-transform`、`tool`                                                                    |
| 转换   | `variable-aggregator`、`assigner`、`list-operator`                                                                      |
| 逻辑   | `if-else`、`human-input`                                                                                                |
| 循环   | `iteration`、`iteration-start`、`loop`、`loop-start`、`loop-end`                                                        |
| 输出   | `end`、`answer`、`note`                                                                                                 |

`iteration-start` / `loop-start` / `loop-end` 是容器锚点：随容器自动创建，不进 palette，不打开侧栏。`unknown` 只留给手册以外的插件 type。

## 快速开始

锁定 pnpm（`packageManager` 字段）。Node 版本见 `.nvmrc`（`^20.19 \|\| ^22.13 \|\| >=24`）。

```bash
nvm use
pnpm install
pnpm dev
```

浏览器打开后即是 playground：顶栏 + 画布，会灌入本地示例 DSL。

## 接到业务应用

完整步骤（workspaces、peer、Vite、YAML、宿主枚举）见 [docs/INTEGRATION.md](docs/INTEGRATION.md)。下面是最短路径。

1. `pnpm extract [输出目录]` 抽出五个包（`--npm` 给 npm 宿主），整棵放进业务 workspaces。不要只拷 `editor`。
2. 业务只声明 `@mg/worker-flow-editor`。peer（`vue`、`element-plus`、`@vue-flow/*`、Lexical 等）由业务安装，且 `vue` 只留一份（Vite `resolve.dedupe: ['vue']`）。
3. 不必再配 `@/` 别名。解析靠各包 `name` + `exports`。
4. 不要 `app.use(ElementPlus)`，不要再引入 Tailwind / shadcn-vue。

```vue
<script setup lang="ts">
import { ref, watch } from 'vue'
import { resolveInitialTheme, ThemeMode, WorkflowConfigProvider } from '@mg/worker-flow-editor'
import EditorPage from './EditorPage.vue'

const theme = ref(resolveInitialTheme())
watch(
  theme,
  (next) => {
    document.documentElement.classList.toggle('dark', next === ThemeMode.Dark)
  },
  { immediate: true },
)
</script>

<template>
  <WorkflowConfigProvider v-model:theme="theme">
    <EditorPage />
  </WorkflowConfigProvider>
</template>
```

```vue
<script setup lang="ts">
import { onMounted } from 'vue'
import { WorkflowEditor, useWorkflowDsl } from '@mg/worker-flow-editor'

const { importDsl, exportDsl } = useWorkflowDsl()

onMounted(async () => {
  importDsl(await yourApi.getWorkflow(id))
})
</script>

<template>
  <div class="page">
    <header><!-- 顶栏自写：useWorkflowMeta / 其余分域 hook --></header>
    <WorkflowEditor :host="host" />
  </div>
</template>
```

```ts
// main.ts
import { createApp } from 'vue'
import '@mg/worker-flow-editor/styles/index.scss'
import App from './App.vue'

createApp(App).mount('#app')
```

要点：

- `WorkflowConfigProvider` 与分域 hook **不能写在同一个 setup**（Vue 不能 inject 自己 provide 的值）。hooks 放到子组件。
- 多编辑器：每个外壳各自一套 provide；`WorkflowHost` 按树注入，不要 `app.provide` 一份共用。
- 外层必须是确定高度，画布才铺得开。
- 文档 IO 走 `useWorkflowDsl()`（`importDsl` / `exportDsl`）。编辑器不提供试运行入口。

### 分域 hook

| Hook                     | 作用                                   |
| ------------------------ | -------------------------------------- |
| `useWorkflowMeta`        | 应用名 + Workflow / Chatflow           |
| `useWorkflowEditorMode`  | 编辑 / 预览                            |
| `useWorkflowDsl`         | 导入 / 导出 / 下载 YAML                |
| `useWorkflowImageExport` | 画布截图（需已挂载编辑器）             |
| `useWorkflowTheme`       | 本树 light / dark                      |
| `useWorkflowHotkeys`     | 快捷键清单；宿主模态可 `setSuspended`  |
| `useWorkflowVariables`   | 环境 / 会话变量栏                      |
| `useWorkflowValidation`  | Issues：`result` / `groups` / `locate` |

库不提供页面级 Header。参考实现见 `apps/playground/src/chrome/header/`（含新建 / 模版 / 性能测试，非稳定公共面）。

## 常用命令

| 命令                   | 作用                                  |
| ---------------------- | ------------------------------------- |
| `pnpm dev`             | playground 开发服务器                 |
| `pnpm build`           | 类型检查 + 生产构建                   |
| `pnpm preview`         | 预览构建产物                          |
| `pnpm verify`          | 提交前门禁：格式 + lint + 类型 + 测试 |
| `pnpm test`            | 全部测试（logic / components 双项目） |
| `pnpm test:logic`      | 纯逻辑（node 环境）                   |
| `pnpm test:components` | 组件（happy-dom，`*.dom.test.ts`）    |
| `pnpm test:coverage`   | 带覆盖率门禁                          |
| `pnpm size:build`      | 构建并检查首屏 gzip 预算              |
| `pnpm analyze`         | 构建并产出 `dist/stats.html`          |
| `pnpm extract`         | 抽出可拷进业务仓的 `worker-flow/`     |

提交走 Conventional Commits（Husky + commitlint）。CI（push / PR）跑 format、lint、typecheck、coverage、build、首屏体积。

## 技术栈

Vue 3.5（`<script setup>` + TypeScript）、Vue Flow 1.48、provide/inject（`useContext`）、Lexical 0.50（注释节点按需加载）、js-yaml、Vite 8（Rolldown）、Vitest 4、Element Plus 按需。UI 不走 Tailwind / shadcn-vue。

## 性能

编辑态三条热路径的单次代价，按规模分档实测（Node 24 / Apple M4 Max，`logic` 测试项目）：

| 节点 | 边   | 吸附未缓存 ms/帧 | 吸附缓存 ms/帧 | 连线校验 ms/次 | 环检测最差 ms/次 |
| ---- | ---- | ---------------- | -------------- | -------------- | ---------------- |
| 100  | 89   | 0.04             | 0.006          | 0.010          | 0.068            |
| 250  | 250  | 0.06             | 0.011          | 0.013          | 0.024            |
| 500  | 518  | 0.11             | 0.020          | 0.023          | 0.028            |
| 750  | 761  | 0.15             | 0.030          | 0.029          | 0.062            |
| 1000 | 1023 | 0.20             | 0.035          | 0.033          | 0.050            |

- 指标来自 `apps/playground/src/lib/perf`：539 节点真实 DSL fixture 切片 / 平铺出各规模，测拖拽吸附（`snapDrag`）、连线合法性（`canConnect`）、环检测（`wouldCreateCycle`）。
- 「吸附缓存」是拖拽手势内复用 `otherBoxes` 的每帧代价；「环检测最差」是从尾节点回溯首节点的全图 DFS。
- 1000 节点下单次代价仍远低于 16ms 帧预算，所以未做网格分桶 / 可达性缓存（预算门禁见 `HOTSPOT_BUDGET`）。
- 复现：`pnpm vitest run apps/playground/src/lib/perf/__tests__/perf-hotspots.test.ts --project logic`，测试会打印这张表。

## 文档

| 文档                                                                                                                       | 内容                                        |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| [CONTEXT.md](docs/CONTEXT.md)                                                                                              | 领域词汇：包、Graph / Insert、Node registry |
| [INTEGRATION.md](docs/INTEGRATION.md)                                                                                      | 接入步骤、peer、Vite、YAML、宿主枚举        |
| [ADR 索引](packages/worker-flow/docs/adr.md)                                                                               | 包 DAG、stores、NodeRules、forms 边界       |
| [数据流架构图.md](docs/数据流架构图.md)                                                                                    | 分层与单向数据流                            |
| [工作流编辑器架构审查.md](docs/工作流编辑器架构审查.md)                                                                    | 架构审查记录                                |
| [F3-节点兼容计划.md](docs/F3-节点兼容计划.md)                                                                              | 缺依赖 / 未注册 type / version 迁移         |
| [Dify节点对比分析报告.md](docs/Dify节点对比分析报告.md)                                                                    | 手册 32 种 vs 本地实现                      |
| [Dify 工作流全量节点类型与 DSL 规范全景手册](docs/Dify 工作流（Workflow）全量节点类型与 DSL 规范全景手册（标准修复版）.md) | 节点 / DSL 手册                             |
| [Vue响应式优化建议.md](docs/Vue响应式优化建议.md)                                                                          | Vue 响应式优化建议                          |

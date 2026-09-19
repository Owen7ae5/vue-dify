# 接入指南

把工作流编辑器接到业务项目。业务应用只依赖 `@mg/worker-flow-editor`，不要直连 `core` / `dsl` / `forms` / `nodes`。

本仓库的 `apps/playground` 就是最小接入样例。

## 现状（先读）

当前包是 `private`，`exports` 指向源码（`.ts` / `.vue`），**还不能**从私服 `npm install @mg/worker-flow-editor` 即用。业务项目把整棵 `packages/worker-flow/` 放进对方的 workspaces 即可。

单宿主 vendor：拷出后不要就地改 vendor 源码。修 bug 回本仓库，再抽一次。不做独立 lib 构建 / semver 发布。

包内 import 已统一为 `@mg/worker-flow-*`，**业务仓库不必再配 `@/` 路径别名**。解析靠各包 `package.json` 的 `name` + `exports` + workspace 链接。

包级环依赖只剩 devDependency：`core` 的测试 setup 依赖 `nodes` 的生产注册表，`nodes` 的 dom 测试依赖 `editor`。源码层无环；跑子包测试时装齐 workspace 依赖即可。

宿主注入（模型 / 工具 / 知识库等接口枚举）已落地：`WorkflowHost` 契约 + `provideWorkflowHost` / `useWorkflowHost`，见第 6 节。图上只存选中值，名单不进 DSL。

## 1. 把包放进业务仓库

推荐：拷整棵 `packages/worker-flow/` 到业务仓库（五个包都要），用 workspaces 挂上。

本仓库提供抽离脚本，产出干净副本（剔除 `node_modules`、全部测试文件与 fixtures，不做编译）：

```bash
pnpm extract [输出目录]          # 默认 <repo>/extracted/worker-flow，供 pnpm 宿主
pnpm extract --npm [输出目录]    # 供 npm 宿主：子包 workspace:* 自动改写成 *
```

把产出的 `worker-flow/` 整棵拷进业务仓库即可：

```
your-app/
  package.json
  packages/worker-flow/   # 或 vendor/worker-flow/，目录名随意
    core/
    dsl/
    forms/
    nodes/
    editor/
  src/
```

### 业务侧用 pnpm

与本仓库一致，可直接保留子包里的 `workspace:*`：

```yaml
# pnpm-workspace.yaml
packages:
  - 'packages/worker-flow/*'
  - 'apps/*' # 若有
```

```json
{
  "dependencies": {
    "@mg/worker-flow-editor": "workspace:*"
  }
}
```

```bash
pnpm install
```

### 业务侧用 npm

`workspace:*` 是 pnpm 协议，npm 不认。用 `pnpm extract --npm` 抽离即可（子包里的 `workspace:*` 已自动改写成 `*`）；若是手动拷贝，则自己把五个包 `package.json` 里的 `workspace:*` 都改成 `*`。

业务根 `package.json`：

```json
{
  "workspaces": ["packages/worker-flow/*"],
  "dependencies": {
    "@mg/worker-flow-editor": "*"
  }
}
```

然后：

```bash
npm install
```

业务应用的依赖里只写 `@mg/worker-flow-editor`，不要再写其余四个包。workspace 会链 editor，editor 再链旁边的包。

不要只拷 `editor` 一个目录。

若暂时不拷代码、用相对路径指到本仓库，五个包都要 `file:`，并且那些包内部的 `workspace:*` 同样得改成 `*` 或对应的 `file:`，只链 editor 会断：

```json
{
  "dependencies": {
    "@mg/worker-flow-editor": "file:../migu-flow/packages/worker-flow/editor",
    "@mg/worker-flow-core": "file:../migu-flow/packages/worker-flow/core",
    "@mg/worker-flow-dsl": "file:../migu-flow/packages/worker-flow/dsl",
    "@mg/worker-flow-forms": "file:../migu-flow/packages/worker-flow/forms",
    "@mg/worker-flow-nodes": "file:../migu-flow/packages/worker-flow/nodes"
  }
}
```

这种 `file:` 适合试一下；长期还是拷进业务仓 + workspaces。

## 2. 业务项目自己装的依赖

这些由**业务应用**安装，版本对齐，且和编辑器共用同一份 `vue`（Vite 里 `resolve.dedupe`）：

```json
{
  "dependencies": {
    "vue": "^3.5.40",
    "element-plus": "^2.14.4",
    "@lucide/vue": "^1.46.0",
    "@vue-flow/core": "^1.48.2",
    "@vue-flow/background": "^1.3.2",
    "@vue-flow/minimap": "^1.5.4",
    "@vue-flow/node-resizer": "^1.5.1",
    "lexical": "0.50.0",
    "@lexical/extension": "0.50.0",
    "@lexical/history": "0.50.0",
    "@lexical/html": "0.50.0",
    "@lexical/link": "0.50.0",
    "@lexical/list": "0.50.0",
    "@lexical/rich-text": "0.50.0",
    "@lexical/selection": "0.50.0",
    "@lexical/utils": "0.50.0",
    "js-yaml": "^5.4.2",
    "file-saver": "^2.0.5",
    "sass": "^1.102.0"
  },
  "devDependencies": {
    "@vitejs/plugin-vue": "^6.0.8",
    "unplugin-element-plus": "^0.11.2",
    "vite": "^8.2.0"
  }
}
```

Lexical 只在注释节点里动态加载，但 DEV 必须写进 `optimizeDeps.include`，否则第一次打开注释编辑会 504。

不要 `app.use(ElementPlus)`。控件样式由 `unplugin-element-plus` 注入。暗色只留 `element-plus/theme-chalk/dark/css-vars.css`（已在 editor 样式里）。不要再引入 Tailwind / shadcn-vue。

## 3. Vite 与 tsconfig

**不必**配置 `@/` paths，本仓库自身也不配——解析全靠各包 `exports`（`./*` 是数组 fallback，覆盖 `*.ts` / `*.vue` / `*/index.*`）。宿主请优先使用 `@mg/worker-flow-editor` 主入口已导出的 composable。

```ts
// vite.config.ts
import vue from '@vitejs/plugin-vue'
import ElementPlus from 'unplugin-element-plus/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue(), ElementPlus({})],
  resolve: {
    dedupe: ['vue'],
  },
  optimizeDeps: {
    include: [
      'lexical',
      '@lexical/extension',
      '@lexical/history',
      '@lexical/html',
      '@lexical/link',
      '@lexical/list',
      '@lexical/rich-text',
      '@lexical/selection',
      '@lexical/utils',
      '@zumer/snapdom',
    ],
  },
})
```

TypeScript 用 `moduleResolution: "bundler"`（或 `node16` / `nodenext`），即可通过各包 `exports`（指向 `.ts`）解析 `@mg/worker-flow-editor` 及深层路径。业务 `tsconfig` **不用**再写一整表 `@mg/*` → 物理路径，除非你的工具链吃不到 `exports`。

`.vue` 里 `import type` + `defineProps<>()` 的类型导入由 `@vue/compiler-sfc` 解析，它按"就近 tsconfig"找配置——抽离产物自带 `packages/worker-flow/tsconfig.json`（bundler resolution）就是给它命中的，不要删。

## 4. 启动与挂载

编辑器状态用 `provide/inject`（`provideEditorStores`），**不再需要 Pinia**。

- 顶栏与画布是兄弟时：在二者共同祖先使用 `WorkflowConfigProvider v-model:theme`（内部调用 `provideEditorStores()` 含 theme），画布侧 `ensureEditorStores()` 复用。**provide 与 `useXxxStore` / 分域 hook 不能写在同一个 setup**（Vue 同组件不能 inject 自己 provide 的值）；hooks 放到子组件。
- 仅画布、无外层 chrome：可只挂 `WorkflowEditor`，内部自行 ensure。
- **多编辑器**：每个编辑器外壳各自 `provideEditorStores()`；不要在多实例共同祖先挂一份。
- **WorkflowHost**：按编辑器树注入（`<WorkflowEditor :host="..." />` 或该树 `provideWorkflowHost`），不要 `app.provide` 一份给多实例共用。

外层必须是确定高度，画布才铺得开。

```ts
// main.ts
import { createApp } from 'vue'
import '@mg/worker-flow-editor/style.css' // tokens + vue-flow/element-plus 样式，单入口
import App from './App.vue'

createApp(App).mount('#app')
```

```vue
<!-- App.vue：WorkflowConfigProvider 作为宿主根，统一受控主题 -->
<script setup lang="ts">
import { ref, watch } from 'vue'
import { resolveInitialTheme, ThemeMode, WorkflowConfigProvider } from '@mg/worker-flow-editor'
import EditorPage from './EditorPage.vue'

const theme = ref(resolveInitialTheme())

watch(
  theme,
  (next) => {
    document.documentElement.classList.toggle('dark', next === ThemeMode.Dark)
    try {
      window.localStorage.setItem('wf-theme', next)
    } catch {
      /* ignore quota / private mode */
    }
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
<!-- EditorPage.vue：顶栏与画布共用祖先 provide 的那份 stores -->
<script setup lang="ts">
import { onMounted } from 'vue'
import { WorkflowEditor, useWorkflowDsl, useWorkflowImageExport, useWorkflowMeta } from '@mg/worker-flow-editor'

const { importDsl, exportDsl } = useWorkflowDsl()
const { exportImage } = useWorkflowImageExport()
const { appName } = useWorkflowMeta()

onMounted(async () => {
  const yaml = await yourApi.getWorkflow(id)
  importDsl(yaml)
})

async function save() {
  await yourApi.saveWorkflow(id, exportDsl())
}

async function exportPng() {
  // 需已挂载 WorkflowEditor；scope: view=当前视图，workflow=整图
  await exportImage({ format: 'png', scope: 'workflow' })
}
</script>

<template>
  <div class="page">
    <!-- 顶栏由宿主自写：左区 useWorkflowMeta，右区拼其余分域 hook -->
    <header>{{ appName }}</header>
    <WorkflowEditor />
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
}
</style>
```

全局高度示例：

```css
html,
body,
#app {
  height: 100%;
  margin: 0;
}
```

空画布用 `useGraphActions().resetToStart()`；演示数据由宿主 `useWorkflowDsl().importDsl(yaml)` 灌入（playground 用本地模版）。

### 分域 hook（推荐接入面）

按业务域分别 import，不要指望一个万能 hook：

| Hook                     | 作用                                                                                                                                                                                                       |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useWorkflowMeta`        | 应用名 + Workflow/Chatflow（`AppMode`）；顶栏左区                                                                                                                                                          |
| `useWorkflowDsl`         | `importDsl` / `exportDsl` / `downloadDsl`                                                                                                                                                                  |
| `useWorkflowImageExport` | `exportImage({ format, scope, download? })`（编辑器挂载后可用）                                                                                                                                            |
| `useWorkflowTheme`       | 本树 light/dark（画布 `.dark`）；切换时 `WorkflowConfigProvider` 向宿主 emit `update:theme`，宿主在 `@update:theme` 里同步 `html.dark` / `localStorage`；初始值走 `<WorkflowConfigProvider v-model:theme>` |
| `useWorkflowHotkeys`     | 帮助清单 + `setSuspended`（宿主模态打开时挂起热键）                                                                                                                                                        |
| `useWorkflowVariables`   | 变量栏开关 + env/conversation 数据                                                                                                                                                                         |
| `useWorkflowValidation`  | `result` / `groups` / `locate`                                                                                                                                                                             |

截图菜单常量：`IMAGE_EXPORT_SECTIONS` / `IMAGE_FORMATS` / `IMAGE_FORMAT_LABEL`。

库不提供页面级 Header。顶栏由宿主自写：左区用 `useWorkflowMeta`，右区按需拼上表其余 hook（不要做万能 Header API）。参考实现见 `apps/playground/src/chrome/header/`（含新建 / 模版 / 性能测试，非稳定公共面）。

## 5. 和业务数据怎么对

编辑器认的是 YAML（Dify 风格 DSL），不是业务表结构。对接层放在业务侧：

```
业务 API  →  importDsl(yaml)  →  画布
画布      →  exportDsl()      →  业务 API
```

文档 IO 优先 `useWorkflowDsl()`。`useGraphActions()` 仍保留（含 `resetToStart` 等），其中 `importYaml` / `exportYaml` / `exportFile` 与 DSL hook 同源。

保存、发布、权限、运行都走业务 API。编辑器不提供试运行入口；业务自己在宿主里挂运行按钮，用 `exportDsl()` 把当前图交给后端。

## 6. 面板里要请求接口的枚举

`formSchema.options` 只适合编译期写死的值（HTTP 方法、代码语言）。

模型、工具、知识库这类名单是业务数据：编辑器只定契约，业务启动时注入实现。Panel `inject` 后调用，不写 URL、不碰鉴权。图上只存选中值。

契约形态（`@mg/worker-flow-editor` 导出的 `WorkflowHost`，定义在 `core/src/domain/ports/types.ts`）：

```ts
export type WorkflowHost = {
  listProviders?: () => Promise<WorkflowHostOption[]>
  listModels?: (provider?: string) => Promise<WorkflowHostOption[]>
  listTools?: () => Promise<WorkflowHostOption[]>
  listDatasets?: () => Promise<WorkflowHostOption[]>
  listAgents?: () => Promise<WorkflowHostOption[]>
}
```

`WorkflowHostOption` 即 `{ label: string; value: string }`。未注入时 `useWorkflowHost()` 返回空对象，对应面板退化为手输。

业务侧（**每个编辑器树各自一份**，勿挂 App 根给多实例共用）：

```ts
import { provideWorkflowHost, WorkflowEditor } from '@mg/worker-flow-editor'

// 方案 A：prop
// <WorkflowEditor :host="host" />

// 方案 B：编辑器外壳 setup
provideWorkflowHost({
  listModels: (provider) => api.getModels(provider),
  listTools: () => api.getTools(),
  listDatasets: () => api.getDatasets(),
})
```

不要在 `nodes` / `forms` 里写 `fetch('/api/...')`，不要把接口结果写进 `form-schemas.ts`，不要把整份名单塞进节点 `data` 再随 YAML 保存。

## 7. 不要做的

- 业务里 `import '@mg/worker-flow-core'` / `nodes` / `forms` / `dsl`
- 只拷 `editor` 一个目录
- 业务用 npm 时在根 `package.json` 写 `workspace:*`，或忘了把子包里的 `workspace:*` 改成 `*`
- 再配一套 `@/` tsconfig paths（已不需要，exports 数组 fallback 覆盖深层导入）
- `app.use(ElementPlus)` 或再引入 Tailwind / shadcn-vue
- 为了对接业务去 fork 一份 Panel
- 指望现在就能从私服 `npm install @mg/worker-flow-editor`

## 检查清单

1. 五个包进 workspaces（npm 侧用 `pnpm extract --npm` 产物，子包 `workspace:*` 已是 `*`）；业务只依赖 `@mg/worker-flow-editor`
2. 业务根目录 `pnpm install` / `npm install`，peer 已装，且 `vue` 只有一份
3. Vite：`unplugin-element-plus` + Lexical `optimizeDeps` + `dedupe: ['vue']`（**无** `@/` alias）
4. tsconfig：`moduleResolution` 能吃包 `exports`；**无** `@/` paths
5. （若有外层顶栏）共同祖先 `provideEditorStores()`；多编辑器则每树各自 provide；host 按树注入 + 外层确定高度
6. 业务存取走 `useWorkflowDsl()`（`importDsl` / `exportDsl`）

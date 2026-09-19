---
description: Chrome feature folders — business modules vs components vs common vs barrel
globs: packages/worker-flow/editor/src/components/workflow/chrome/**/*
alwaysApply: false
---

# Chrome 功能目录约定

适用于 `editor/src/components/workflow/chrome/` 下按功能聚合的目录（如 `sidebar/variables/`）。**按实际需要拆，不强行凑目录。**

## 布局

```
<feature>/
  index.ts              # 功能对外出口（barrel）：只 re-export 对外要用的业务模块
  <BusinessModule>/     # 同一业务、非公共（如 EnvVariables / ConversationVariables）
    index.vue
    index.ts            # 模块自出口：default + 具名
    Tips.vue            # 仅该业务用到的子件
    catalog.ts          # 仅该业务用到的逻辑
  components/           # 跨业务复用的 Vue 组件
  common/               # 跨业务复用的纯 JS/TS（无则不要空建）
```

**单业务模块（只有一个对外入口）**：不要再套一层 `<BusinessModule>/`。入口直接落在功能根：

```
history/                # GOOD：单模块压平
  index.ts              # export { default as HistoryToolbar } from './index.vue'
  index.vue
  HistoryPanel.vue      # 私有子件

operator/
  index.ts
  index.vue
  ExportImageMenu.vue
```

多业务模块（如 `variables/` 的 Env / Conversation / System）才用上面的 `<BusinessModule>/` 分目录。

## 规则

- **`index.ts`（功能根）**：外部（如 `VariablesPanel.vue`）只从这里 import 业务模块，不要深挖 `./EnvVariables` 等路径。只导出对外需要的符号；模块内部的 `Tips` / `catalog` 默认不往外抛。
- **业务模块**：同属一块业务且不给别的模块复用 → 放进该业务目录（`index.vue` + 专属子文件）；模块 `index.ts` 提供 `default` 与具名，供根 `index.ts` 收敛。
- **`index.vue` 必须 `defineOptions({ name })`**：业务模块入口（以及同形态的 `common/*/index.vue`）在 `<script setup>` 里写 `defineOptions({ name: '模块名' })`，`name` 与目录名 / 具名导出一致（如 `EnvVariables`、`BlockIcon`）。`<script setup>` 默认没有可靠组件名，DevTools / keep-alive / 递归依赖它。
- **`components/`**：≥2 个业务模块共用的 SFC → 放这里（如 `VariableListCard`）。
- **`common/`**：≥2 个业务模块共用的纯逻辑/常量 → 放这里；**当前没有公共 JS 就不要建空 `common/`**。
- 仅单业务使用的 `catalog.ts`、文案常量等，留在该业务目录内，不要为了「看起来对称」抽到 `common/`。

## 示例

```ts
// variables/index.ts — GOOD：根 barrel
export { EnvVariables } from './EnvVariables'
export { ConversationVariables } from './ConversationVariables'
export { SystemVariables } from './SystemVariables'

// VariablesPanel.vue — GOOD
import { EnvVariables, ConversationVariables, SystemVariables } from './variables'

// EnvVariables/index.vue — GOOD：入口具名
defineOptions({ name: 'EnvVariables' })

// BAD：跳过 barrel 深路径
import EnvVariables from './variables/EnvVariables'

// BAD：index.vue 缺 name
<script setup lang="ts">
// 没有 defineOptions({ name: '...' })
</script>
```

## 反例

```
# BAD：没有公共 JS 却空建 common/
variables/common/.gitkeep

# BAD：只有 SystemVariables 用的 catalog 硬抽到 common/
variables/common/system-var-catalog.ts

# GOOD：catalog 留在业务内；公共卡放 components/
variables/SystemVariables/catalog.ts
variables/components/VariableListCard.vue
```

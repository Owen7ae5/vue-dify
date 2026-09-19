# Vue 响应式优化建议报告

## 当前响应式使用现状

### 已使用的优化技术

1. **shallowRef**: 在 workflowStore 中用于 nodes/edges 等大型数组
2. **markRaw**: 在历史快照和节点组件中使用
3. **reactive**: Store 外层包装

### 主要问题

- 部分地方使用 `ref` 存储大型对象，可以改为 `shallowRef`
- 部分计算属性可以优化为浅层计算
- 一些组件局部状态可以优化

## 具体优化建议

### 1. shallowRef 替换 ref 优化

#### 1.1 ui/store.ts - 优化大型对象存储

**当前代码**:

```typescript
// packages/worker-flow/editor/src/stores/ui/store.ts
const clipboard = shallowRef<WorkflowGraph | null>(null) // ✅ 已经优化
```

**优化建议**: 这个文件已经正确使用了 `shallowRef`，保持现状。

#### 1.2 canvas/store.ts - 优化对象类型状态

**当前代码**:

```typescript
// packages/worker-flow/editor/src/stores/canvas/store.ts
const nodeMenu = ref<NodeMenuState | null>(null)
const edgeMenu = ref<EdgeMenuState | null>(null)
const selectionMenu = ref<{ x: number; y: number } | null>(null)
const paneMenu = ref<{ x: number; y: number; flowX: number; flowY: number } | null>(null)
const selector = ref<BlockSelectorState>(emptySelector())
const candidate = ref<CandidateState | null>(null)
const pointer = ref<XYPosition | null>(null)
const connecting = ref<{ active: boolean; sourceId?: string; sourceHandle?: string }>({ active: false })
```

**优化建议**: 这些都是对象类型的状态，建议改为 `shallowRef`：

```typescript
const nodeMenu = shallowRef<NodeMenuState | null>(null)
const edgeMenu = shallowRef<EdgeMenuState | null>(null)
const selectionMenu = shallowRef<{ x: number; y: number } | null>(null)
const paneMenu = shallowRef<{ x: number; y: number; flowX: number; flowY: number } | null>(null)
const selector = shallowRef<BlockSelectorState>(emptySelector())
const candidate = shallowRef<CandidateState | null>(null)
const pointer = shallowRef<XYPosition | null>(null)
const connecting = shallowRef<{ active: boolean; sourceId?: string; sourceHandle?: string }>({ active: false })
```

**理由**: 这些对象主要整体替换，不需要深层响应式跟踪。

#### 1.3 CandidateNode.vue - 优化鼠标位置

**当前代码**:

```typescript
// packages/worker-flow/editor/src/components/workflow/chrome/canvas/CandidateNode.vue
const mouse = ref({ x: candidate.value?.x ?? 0, y: candidate.value?.y ?? 0 })
```

**优化建议**: 改为 `shallowRef`：

```typescript
const mouse = shallowRef({ x: candidate.value?.x ?? 0, y: candidate.value?.y ?? 0 })
```

**理由**: 鼠标位置频繁更新，不需要深层响应式。

#### 1.4 BlockSelector.vue - 优化搜索关键词

**当前代码**:

```typescript
// packages/worker-flow/editor/src/components/workflow/chrome/canvas/BlockSelector.vue
const keyword = ref('')
```

**优化建议**: 保持 `ref`，因为这是字符串基本类型，`shallowRef` 对基本类型没有优势。

#### 1.5 ZoomToolbar.vue - 优化菜单状态

**当前代码**:

```typescript
// packages/worker-flow/editor/src/components/workflow/chrome/toolbar/ZoomToolbar.vue
const menuOpen = ref(false)
const menuAnchor = ref<PopoverBox | null>(null)
```

**优化建议**:

- `menuOpen` 保持 `ref`（基本类型）
- `menuAnchor` 改为 `shallowRef`：

```typescript
const menuAnchor = shallowRef<PopoverBox | null>(null)
```

**理由**: `menuAnchor` 是对象类型，主要整体替换。

### 2. shallowReactive 替换 reactive 优化

#### 2.1 Store 创建函数

**当前代码**: 所有 store 都使用 `reactive` 包装

**优化建议**: 大部分情况下 `reactive` 是合适的，因为需要完整的响应式。但如果某些 store 的内部状态不经常深层变化，可以考虑：

```typescript
// 对于主要整体替换的 store，可以考虑 shallowReactive
export function createCanvasStore() {
  return shallowReactive(createWorkflowChrome())
}
```

**注意**: 需要仔细测试，因为 `shallowReactive` 只对顶层属性做响应式。

### 3. markRaw 更多使用场景

#### 3.1 节点数据中的大型配置对象

**当前代码**: workflowStore 中的节点数据

**优化建议**: 对于节点数据中的大型配置对象，可以考虑使用 `markRaw`：

```typescript
// 在设置节点数据时，对于大型配置对象
function hydrateGraph(next: WorkflowGraph, selectId: string | null) {
  const processedNodes = next.nodes.map((node) => ({
    ...node,
    data: {
      ...node.data,
      // 对于大型配置对象使用 markRaw
      config: node.data.config ? markRaw(node.data.config) : undefined,
    },
  }))
  setGraph(presentGraph(markSelected({ nodes: processedNodes, edges: next.edges }, selectId), selectId))
}
```

**理由**: 大型配置对象通常整体替换，不需要深层响应式跟踪。

#### 3.2 第三方库对象

**当前代码**: 组件中可能包含第三方库实例

**优化建议**: 对于第三方库的实例对象，使用 `markRaw`：

```typescript
// 比如编辑器实例、图表实例等
const editorInstance = markRaw(createEditor())
```

### 4. computed 优化

#### 4.1 使用 computed 的缓存机制

**当前代码**: 很多地方正确使用了 computed

**优化建议**: 确保在以下场景使用 computed 而不是方法调用：

```typescript
// ✅ 好 - 使用 computed 缓存
const filteredNodes = computed(() => nodes.value.filter((node) => node.selected))

// ❌ 差 - 每次调用都重新计算
function getFilteredNodes() {
  return nodes.value.filter((node) => node.selected)
}
```

#### 4.2 复杂计算使用 computed 缓存

**优化建议**: 对于复杂计算，确保使用 computed：

```typescript
// ui/store.ts 中的一些计算
const dockPanes = computed(() =>
  dockPaneSizes(editorViewportWidth.value, nodePanelOpen.value, variablesOpen.value, nodePanelWidth.value),
)
```

这个已经正确实现，保持现状。

### 5. 其他优化技术

#### 5.1 使用 toRaw 获取原始对象

**当前代码**: 在需要传递给外部库时

**优化建议**: 在需要将响应式对象传递给不支持响应式的第三方库时，使用 `toRaw`：

```typescript
import { toRaw } from 'vue'

// 传递给第三方库
externalLibrary.process(toRaw(reactiveObject))
```

#### 5.2 使用 shallowReadonly 保护只读数据

**优化建议**: 对于需要只读访问的大型数据，使用 `shallowReadonly`：

```typescript
import { shallowReadonly } from 'vue'

// 提供只读访问
const readonlyNodes = shallowReadonly(nodes)
```

#### 5.3 使用 triggerRef 手动触发更新

**优化建议**: 在使用 `shallowRef` 时，如果需要手动触发更新：

```typescript
import { triggerRef } from 'vue'

const data = shallowRef(largeObject)

// 修改深层属性后手动触发
data.value.deepProperty = newValue
triggerRef(data)
```

### 6. 组件级优化

#### 6.1 v-memo 优化列表渲染

**当前代码**: 列表渲染

**优化建议**: 对于静态列表或变化不频繁的列表，使用 `v-memo`：

```vue
<div v-for="item in items" :key="item.id" v-memo="[item.id, item.status]">
  {{ item.name }}
</div>
```

#### 6.2 使用 defineComponent 优化类型推断

**当前代码**: 大部分组件使用了 `<script setup>`

**优化建议**: 保持现状，`<script setup>` 已经提供了很好的类型推断。

## 优先级排序

### 高优先级（性能提升明显）

1. **canvas/store.ts** 中的对象类型状态改为 `shallowRef`
2. **CandidateNode.vue** 中的 mouse 改为 `shallowRef`
3. **ZoomToolbar.vue** 中的 menuAnchor 改为 `shallowRef`

### 中优先级（代码质量提升）

1. 在节点数据中对大型配置对象使用 `markRaw`
2. 在第三方库实例上使用 `markRaw`
3. 添加 `toRaw` 使用场景

### 低优先级（需要谨慎测试）

1. 考虑在适当场景使用 `shallowReactive`
2. 添加 `v-memo` 优化列表渲染
3. 使用 `shallowReadonly` 保护只读数据

## 实施建议

### 渐进式实施

1. 先实施高优先级的优化
2. 每次优化后进行充分测试
3. 监控性能指标变化
4. 逐步扩展到中低优先级项目

### 测试重点

1. 节点拖拽、连接等高频操作
2. 大型工作流的加载和编辑
3. 历史记录的撤销重做
4. 组件的响应式更新

### 性能监控

1. 使用 Vue DevTools 监控组件更新
2. 使用 Chrome Performance 分析渲染性能
3. 对比优化前后的内存使用和渲染时间

## 注意事项

### shallowRef 的限制

- 只对 `.value` 的替换做响应式
- 深层属性变化不会触发更新
- 需要时配合 `triggerRef` 使用

### markRaw 的限制

- 对象永远不会变为响应式
- 不能在响应式上下文中使用
- 适用于只读或很少变化的数据

### 测试覆盖

- 确保所有优化都有对应的测试用例
- 特别关注边界条件和异常情况
- 回归测试确保不破坏现有功能

## 总结

当前项目已经使用了一些 Vue 响应式优化技术（shallowRef、markRaw），还有进一步优化的空间。主要优化方向是：

1. 将更多对象类型的状态改为 `shallowRef`
2. 在合适的场景使用 `markRaw`
3. 充分利用 computed 的缓存机制
4. 在列表渲染中使用 `v-memo`

这些优化预期可以：

- 减少不必要的响应式追踪开销
- 降低内存使用
- 提升大型工作流的编辑性能
- 改善高频交互的响应速度

建议按优先级逐步实施，每次优化后进行充分测试，确保不引入新的问题。

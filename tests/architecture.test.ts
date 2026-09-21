import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const repoRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..')

const LAYERS: Record<string, string> = {
  domain: 'packages/worker-flow/core/src/domain',
  types: 'packages/worker-flow/core/src/types',
  stores: 'packages/worker-flow/editor/src/stores',
  dsl: 'packages/worker-flow/dsl/src',
  nodes: 'packages/worker-flow/nodes/src',
  'nodes/registry': 'packages/worker-flow/nodes/src/core/registry',
  composables: 'packages/worker-flow/editor/src/composables',
  components: 'packages/worker-flow/editor/src/components',
  'nodes/ui/_base': 'packages/worker-flow/nodes/src/ui/_base',
  'components/workflow/chrome': 'packages/worker-flow/editor/src/components/workflow/chrome',
}

/** 不用 fs/promises 的 glob：它到 Node 22 才可用，而本项目 engines 支持 Node 20 */
function sourceFiles(dir: string, includeTests = false) {
  const rel = LAYERS[dir] ?? dir
  const base = path.join(repoRoot, rel)
  return readdirSync(base, { recursive: true, encoding: 'utf8' })
    .filter((entry) => /\.(ts|vue)$/.test(entry) && (includeTests || !entry.includes('__tests__')))
    .map((entry) => path.join(rel, entry))
    .sort()
}

const IMPORT_RE = /^\s*(?:import|export)\b[^'"\n]*from\s*['"]([^'"]+)['"]/gm
const BARE_IMPORT_RE = /^\s*import\s*['"]([^'"]+)['"]/gm

const PKG = {
  core: '@mg/worker-flow-core',
  dsl: '@mg/worker-flow-dsl',
  nodes: '@mg/worker-flow-nodes',
  editor: '@mg/worker-flow-editor',
} as const

const BANNED_CANVAS_PKG = '@mg/worker-flow-canvas'
const BANNED_FORMS_PKG = '@mg/worker-flow-forms'

function importsCanvasPkg(specifier: string) {
  return specifier === BANNED_CANVAS_PKG || specifier.startsWith(`${BANNED_CANVAS_PKG}/`)
}

function importsFormsPkg(specifier: string) {
  return specifier === BANNED_FORMS_PKG || specifier.startsWith(`${BANNED_FORMS_PKG}/`)
}

/** `@mg/worker-flow-editor/stores` 或带更深层路径 */
function pkgPath(name: string, sub?: string) {
  if (!sub) return (s: string) => s === name || s.startsWith(`${name}/`)
  const base = `${name}/${sub}`
  return (s: string) => s === base || s.startsWith(`${base}/`)
}

function importsOf(relativePath: string) {
  const source = readFileSync(path.join(repoRoot, relativePath), 'utf8')
  const specifiers: string[] = []
  for (const match of source.matchAll(IMPORT_RE)) {
    if (match[1]) specifiers.push(match[1])
  }
  for (const match of source.matchAll(BARE_IMPORT_RE)) {
    if (match[1]) specifiers.push(match[1])
  }
  return specifiers
}

/** 收集 `dir` 下所有文件中命中 `forbidden` 的 import，返回 `文件 -> 说明符` 列表 */
function violations(dir: string, forbidden: (specifier: string) => boolean, includeTests = false) {
  const found: string[] = []
  for (const file of sourceFiles(dir, includeTests)) {
    for (const specifier of importsOf(file)) {
      if (forbidden(specifier)) found.push(`${file} -> ${specifier}`)
    }
  }
  return found
}

/**
 * 这些断言守护的是整套架构赖以成立的前提，而非风格偏好。
 *
 * ESLint 已配置了等价的 import-x/no-restricted-paths 与 no-restricted-imports 规则，
 * 但 lint 可以被 --no-verify 或 eslint-disable 绕过，测试不能。两者互为冗余是有意的。
 */
describe('架构守卫', () => {
  it('domain 层不依赖 vue / pinia / 画布库', () => {
    const found = violations(
      'domain',
      (s) => s === 'vue' || s === 'pinia' || s.startsWith('vue/') || s.startsWith('@vue-flow/'),
    )
    expect(found).toEqual([])
  })

  it('domain 层不依赖上层（stores / composables / components / nodes）', () => {
    const found = violations(
      'domain',
      (s) =>
        pkgPath(PKG.editor)(s) ||
        pkgPath(PKG.nodes)(s) ||
        importsFormsPkg(s) ||
        importsCanvasPkg(s),
    )
    expect(found).toEqual([])
  })

  it('types 层不依赖任何实现层', () => {
    const found = violations(
      'types',
      (s) =>
        pkgPath(PKG.core, 'domain')(s) ||
        pkgPath(PKG.editor)(s) ||
        pkgPath(PKG.nodes)(s) ||
        importsFormsPkg(s) ||
        pkgPath(PKG.dsl)(s) ||
        importsCanvasPkg(s),
    )
    expect(found).toEqual([])
  })

  it('stores 层不反向依赖编排层与组件层', () => {
    const found = violations(
      'stores',
      (s) =>
        pkgPath(PKG.editor, 'composables')(s) ||
        pkgPath(PKG.editor, 'components')(s) ||
        importsFormsPkg(s) ||
        importsCanvasPkg(s),
    )
    expect(found).toEqual([])
  })

  it('dsl 层只依赖 domain 与 types', () => {
    const found = violations(
      'dsl',
      (s) =>
        pkgPath(PKG.editor)(s) ||
        pkgPath(PKG.nodes)(s) ||
        importsFormsPkg(s) ||
        importsCanvasPkg(s),
    )
    expect(found).toEqual([])
  })

  it('domain 层确实存在且被守卫覆盖（防止 glob 失效导致断言空跑）', () => {
    const files = sourceFiles('domain')
    expect(files.length).toBeGreaterThan(15)
    expect(files.some((f) => f.endsWith('node-rules.ts'))).toBe(true)
  })

  /**
   * `AnyNodePatch` 是「所有节点字段的 Partial 并集」，供 domain 与插件契约做类型无关的
   * 搬运。组件层一旦拿到它，「面板能读任意节点字段」就复活了——这正是 Phase 1 删掉
   * `nodeFields()` / `selectedFields` 要消除的东西。面板应走 `useNodeData<K>()`。
   */
  it('AnyNodePatch 不泄漏到组件层', () => {
    const found = [
      ...sourceFiles('components'),
      ...sourceFiles('nodes/ui/_base'),
      ...sourceFiles('packages/worker-flow/editor/src/canvas'),
    ].filter((file) => /\bAnyNodePatch\b/.test(readFileSync(path.join(repoRoot, file), 'utf8')))
    expect(found).toEqual([])
  })

  it('摊平判别联合的 nodeFields / selectedFields 已彻底移除', () => {
    const offenders: string[] = []
    for (const dir of ['components', 'composables', 'stores', 'domain', 'types', 'nodes']) {
      for (const file of sourceFiles(dir)) {
        const source = readFileSync(path.join(repoRoot, file), 'utf8')
        // 只查代码引用，注释里的历史说明不算
        const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
        if (/\b(nodeFields|selectedFields)\b/.test(code)) offenders.push(file)
      }
    }
    expect(offenders).toEqual([])
  })

  it('节点规则通过 bindNodeRules 注入，而非由 domain 直接 import 注册表', () => {
    const source = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/core/src/domain/node-rules.ts'),
      'utf8',
    )
    expect(source).toContain('export function bindNodeRules')
    expect(
      importsOf('packages/worker-flow/core/src/domain/node-rules.ts').some(pkgPath(PKG.nodes)),
    ).toBe(false)
  })

  it('注册表实现不依赖 vue（逻辑测试必须能在 node 环境跑）', () => {
    const found = violations(
      'nodes/registry',
      (s) =>
        s === 'vue' || s.startsWith('vue/') || s.startsWith('@vue-flow/') || s === '@lucide/vue',
    )
    expect(found).toEqual([])
  })

  it('节点逻辑层不 import @lucide/vue（图标名是字符串，映射在 BlockIcon）', () => {
    const found: string[] = []
    for (const file of sourceFiles('nodes')) {
      if (file.includes('/ui/')) continue
      // Panel.vue / Body.vue 均为视图组件（对应 Dify 的 node.tsx/panel.tsx 同目录约定）
      if (file.endsWith('Panel.vue') || file.endsWith('Body.vue')) continue
      for (const specifier of importsOf(file)) {
        if (specifier === '@lucide/vue') found.push(`${file} -> ${specifier}`)
      }
    }
    expect(found).toEqual([])
  })

  it('应用层不手写 svg，图标走 @lucide/vue', () => {
    const offenders: string[] = []
    for (const dir of ['components', 'nodes'] as const) {
      for (const file of sourceFiles(dir)) {
        const source = readFileSync(path.join(repoRoot, file), 'utf8')
        if (source.includes('<svg')) offenders.push(file)
      }
    }
    expect(offenders).toEqual([])
  })

  it('兼容壳 plugin.ts / catalog.ts / legacy.ts / descriptor.ts 已删除', () => {
    const gone = [
      'packages/worker-flow/nodes/src/plugin.ts',
      'packages/worker-flow/nodes/src/catalog.ts',
      'packages/worker-flow/nodes/src/core/registry/legacy.ts',
      'packages/worker-flow/core/src/domain/descriptor.ts',
    ]
    expect(gone.filter((file) => existsSync(path.join(repoRoot, file)))).toEqual([])
  })

  it('测试隔离：core setup 不再直接依赖 nodes，生产规则由 nodes/test/setup-node-rules.ts 提供', () => {
    expect(
      existsSync(path.join(repoRoot, 'packages/worker-flow/core/src/test/register-nodes.ts')),
    ).toBe(false)
    const setup = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/core/src/test/setup-logic.ts'),
      'utf8',
    )
    expect(setup).toContain('beforeEach')
    expect(setup).toContain('createStubNodeRules')
    expect(
      importsOf('packages/worker-flow/core/src/test/setup-logic.ts').some(pkgPath(PKG.nodes)),
    ).toBe(false)
    expect(
      existsSync(
        path.join(repoRoot, 'packages/worker-flow/nodes/src/core/test/setup-node-rules.ts'),
      ),
    ).toBe(true)
  })

  it('workflow store 不依赖 chrome / history / ui / facade / validation / canvas', () => {
    const found = violations(
      'packages/worker-flow/editor/src/stores/workflow',
      (s) =>
        pkgPath(PKG.editor, 'stores/chrome')(s) ||
        pkgPath(PKG.editor, 'stores/chrome-session')(s) ||
        pkgPath(PKG.editor, 'stores/history')(s) ||
        pkgPath(PKG.editor, 'stores/ui')(s) ||
        pkgPath(PKG.editor, 'stores/validation')(s) ||
        pkgPath(PKG.editor, 'stores/canvas')(s),
    )
    expect(found).toEqual([])
  })

  it('workflow-meta 不依赖 chrome / history / facade', () => {
    const found = violations(
      'packages/worker-flow/editor/src/stores/workflow-meta',
      (s) =>
        pkgPath(PKG.editor, 'stores/chrome')(s) ||
        pkgPath(PKG.editor, 'stores/chrome-session')(s) ||
        pkgPath(PKG.editor, 'stores/history')(s),
    )
    expect(found).toEqual([])
  })

  it('canvas / ui 各自 useContext，无 chrome 聚合 store', () => {
    const canvas = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/editor/src/stores/canvas/store.ts'),
      'utf8',
    )
    const ui = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/editor/src/stores/ui/store.ts'),
      'utf8',
    )
    expect(canvas).toContain('useContext')
    expect(ui).toContain('useContext')
    expect(
      existsSync(path.join(repoRoot, 'packages/worker-flow/editor/src/stores/chrome.ts')),
    ).toBe(false)
  })

  it('ui store 不依赖 history', () => {
    const found = violations('packages/worker-flow/editor/src/stores/ui', (s) =>
      pkgPath(PKG.editor, 'stores/history')(s),
    )
    expect(found).toEqual([])
  })

  it('validation store 只依赖 workflow，不依赖 chrome / history', () => {
    const found = violations(
      'packages/worker-flow/editor/src/stores/validation',
      (s) =>
        pkgPath(PKG.editor, 'stores/chrome')(s) ||
        pkgPath(PKG.editor, 'stores/history')(s) ||
        pkgPath(PKG.editor, 'stores/canvas')(s) ||
        pkgPath(PKG.editor, 'stores/ui')(s),
    )
    expect(found).toEqual([])
    expect(
      violations(
        'packages/worker-flow/editor/src/stores/validation',
        pkgPath(PKG.editor, 'stores/workflow'),
      ).length,
    ).toBeGreaterThan(0)
  })

  it('eslint store 内层 zone 的 target 必须是真实目录（扁平 .ts 会静默空转）', () => {
    const source = readFileSync(path.join(repoRoot, 'eslint.config.ts'), 'utf8')
    const targets = [
      'packages/worker-flow/editor/src/stores/workflow',
      'packages/worker-flow/editor/src/stores/workflow-meta',
      'packages/worker-flow/editor/src/stores/validation',
    ]
    for (const target of targets) {
      expect(source).toContain(`./${target}`)
      expect(existsSync(path.join(repoRoot, target))).toBe(true)
      expect(existsSync(path.join(repoRoot, `${target}.ts`))).toBe(false)
    }
    expect(source).not.toContain('stores/chrome.ts')
  })

  it('workflow facade 文件已删除', () => {
    expect(
      existsSync(path.join(repoRoot, 'packages/worker-flow/editor/src/stores/workflow-facade.ts')),
    ).toBe(false)
  })

  it('各 store 行数不超过分层上限', () => {
    function lineCount(relativePath: string) {
      const text = readFileSync(path.join(repoRoot, relativePath), 'utf8')
      return (text.match(/\n/g) ?? []).length
    }
    expect(
      lineCount('packages/worker-flow/editor/src/stores/workflow/store.ts'),
    ).toBeLessThanOrEqual(300)
    expect(lineCount('packages/worker-flow/editor/src/stores/canvas/store.ts')).toBeLessThanOrEqual(
      550,
    )
    expect(lineCount('packages/worker-flow/editor/src/stores/ui/index.ts')).toBeLessThanOrEqual(20)
    expect(
      lineCount('packages/worker-flow/editor/src/stores/validation/store.ts'),
    ).toBeLessThanOrEqual(110)
  })

  it('panels 目录不引用 workflow facade', () => {
    expect(
      violations('nodes/ui/_base', (s) => pkgPath(PKG.editor, 'stores/workflow-facade')(s)),
    ).toEqual([])
  })

  it('chrome 目录不引用 workflow facade', () => {
    expect(
      violations('components/workflow/chrome', (s) =>
        pkgPath(PKG.editor, 'stores/workflow-facade')(s),
      ),
    ).toEqual([])
  })

  it('nodes 目录（含测试）不引用 workflow facade', () => {
    expect(
      violations('nodes', (s) => pkgPath(PKG.editor, 'stores/workflow-facade')(s), true),
    ).toEqual([])
  })

  it('components 不引用 workflow facade', () => {
    expect(
      violations('components', (s) => pkgPath(PKG.editor, 'stores/workflow-facade')(s), true),
    ).toEqual([])
  })

  it('不引入 reka-ui / shadcn-vue / Tailwind', () => {
    const dirs = [
      'composables',
      'stores',
      'domain',
      'types',
      'nodes',
      'dsl',
      'components',
      'nodes/ui/_base',
    ]
    const banned = (s: string) =>
      s === 'reka-ui' ||
      s.startsWith('reka-ui/') ||
      s === 'shadcn-vue' ||
      s === 'tailwindcss' ||
      s.startsWith('tailwindcss/') ||
      s === `${PKG.editor}/components/ui` ||
      s.startsWith(`${PKG.editor}/components/ui/`)
    const found = dirs.flatMap((dir) => violations(dir, banned, true))
    expect(found).toEqual([])
  })

  it('旧 UI kit 目录已删除', () => {
    expect(existsSync(path.join(repoRoot, 'packages/worker-flow/editor/src/components/ui'))).toBe(
      false,
    )
    expect(existsSync(path.join(repoRoot, 'src/components/placed-layer'))).toBe(false)
    expect(existsSync(path.join(repoRoot, 'components.json'))).toBe(false)
  })

  it('composables 目录（含测试）不引用 workflow facade', () => {
    expect(
      violations('composables', (s) => pkgPath(PKG.editor, 'stores/workflow-facade')(s), true),
    ).toEqual([])
  })

  it('stores 不引用 workflow facade', () => {
    expect(
      violations('stores', (s) => pkgPath(PKG.editor, 'stores/workflow-facade')(s), true),
    ).toEqual([])
  })

  it('VueFlow 显式关闭 elevate-edges-on-select，zIndex 只由 projectLayers 决定', () => {
    const source = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/editor/src/canvas/components/WorkflowCanvas.vue'),
      'utf8',
    )
    expect(source).toMatch(/:elevate-edges-on-select="false"/)
    expect(source).toMatch(/:elevate-nodes-on-select="false"/)
  })

  it('vue-flow__nodes 不建层叠上下文，内部边才能按 zIndex 插进节点之间', () => {
    const source = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/editor/src/styles/vue-flow.scss'),
      'utf8',
    )
    expect(source).not.toMatch(/\.vue-flow__nodes\s*\{[^}]*isolation/)
    expect(source).not.toMatch(/\.vue-flow__nodes\s*\{[^}]*z-index/)
  })

  it('note 壳同步挂载，Lexical 只从编辑器异步进入', () => {
    const shells = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/nodes/src/ui/shells/index.ts'),
      'utf8',
    ).replace(/\/\*[\s\S]*?\*\//g, '')
    expect(shells).toMatch(/import NoteNode from '\.\/NoteNode\.vue'/)
    expect(shells).not.toContain("import('./NoteNode.vue')")
    expect(shells).not.toMatch(/await\s+import\(/)

    const note = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/nodes/src/ui/shells/NoteNode.vue'),
      'utf8',
    ).replace(/\/\*[\s\S]*?\*\//g, '')
    expect(note).not.toMatch(new RegExp(`from '${PKG.nodes}/note-editor['"]`))
    expect(note).toContain(`import NoteToolbar from '${PKG.nodes}/ui/note/NoteToolbar.vue'`)
    expect(note).not.toContain(`import('${PKG.nodes}/ui/note/NoteToolbar.vue')`)
    expect(note).toContain('defineAsyncComponent')
    expect(note).toContain("import('./NoteEditorSession.vue')")
    expect(note).not.toContain(`import('${PKG.nodes}/ui/note-editor/ui/NoteEditor.vue')`)
    expect(note).not.toContain(`import('${PKG.nodes}/ui/note-editor/ui/NoteEditorProvider.vue')`)
    expect(note).not.toMatch(/await\s+import\(/)

    const toolbar = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/nodes/src/ui/note/NoteToolbar.vue'),
      'utf8',
    ).replace(/\/\*[\s\S]*?\*\//g, '')
    expect(toolbar).not.toMatch(/note-editor\/(?:lexical\/)?commands/)
    expect(toolbar).not.toContain("import('./NoteFormatBar.vue')")

    const session = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/nodes/src/ui/shells/NoteEditorSession.vue'),
      'utf8',
    ).replace(/\/\*[\s\S]*?\*\//g, '')
    expect(session).toContain(`from '${PKG.nodes}/ui/note-editor/ui/NoteEditor.vue'`)
    expect(session).toContain(`from '${PKG.nodes}/ui/note-editor/ui/NoteEditorProvider.vue'`)
    expect(session).toContain(`from '${PKG.nodes}/ui/index'`)
    expect(session).toContain('NoteFormatBar')
  })

  it('DEV 预构建列出 Lexical，避免点击编辑时 504 Outdated Optimize Dep', () => {
    const vite = readFileSync(path.join(repoRoot, 'vite.config.ts'), 'utf8')
    expect(vite).toContain('optimizeDeps')
    for (const dep of [
      'lexical',
      '@lexical/extension',
      '@lexical/history',
      '@lexical/html',
      '@lexical/link',
      '@lexical/list',
      '@lexical/rich-text',
      '@lexical/selection',
      '@lexical/utils',
    ]) {
      expect(vite).toContain(`'${dep}'`)
    }
    expect(vite).toContain('packages/worker-flow/nodes/src/ui/shells/NoteEditorSession.vue')
  })

  it('NoteNode 只读态走 HTML，编辑态才挂 NoteEditorSession', () => {
    const source = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/nodes/src/ui/shells/NoteNode.vue'),
      'utf8',
    )
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
    expect(code).toContain('renderNoteHtml')
    expect(code).toContain('v-html="readonlyHtml"')
    expect(code).toContain('v-if="editing"')
    expect(code).toContain('NoteEditorSession')
    expect(code).not.toMatch(/<NoteEditorProvider :value="editorValue">/)
  })

  it('视口裁剪不按拖拽关；nested-scope 只钉子孙，截图 / 整图重布局才关裁剪', () => {
    const domain = readFileSync(
      path.join(repoRoot, 'packages/worker-flow/core/src/domain/canvas/nested-scope.ts'),
      'utf8',
    ).replace(/\/\*[\s\S]*?\*\//g, '')
    const canvas =
      readFileSync(
        path.join(repoRoot, 'packages/worker-flow/editor/src/canvas/composables/useCanvas.ts'),
        'utf8',
      ).replace(/\/\*[\s\S]*?\*\//g, '') +
      readFileSync(
        path.join(
          repoRoot,
          'packages/worker-flow/editor/src/canvas/composables/useCanvasViewport.ts',
        ),
        'utf8',
      ).replace(/\/\*[\s\S]*?\*\//g, '')
    expect(domain).toContain('nestedScopePinIds')
    expect(domain).toContain('withNestedScopePinned')
    expect(domain).toContain('relayoutingCanvas')
    expect(domain).not.toMatch(/\bdraggingNestedScope\b/)
    expect(domain).not.toMatch(/\bnodeDragging\b/)
    expect(canvas).toContain('relayoutingCanvas')
    expect(canvas).toContain('updateNodeInternals')
    expect(canvas).not.toMatch(/\bdraggingNestedScope\b/)
    expect(canvas).not.toMatch(/\bisDraggingNestedScope\b/)
    expect(canvas).not.toMatch(/\bnodeDragging\b/)
  })

  it('composables / components 不绕过 store 就地写节点或 chrome 标志', () => {
    const MUTATION =
      /\.width\s*=(?!=)|\.height\s*=(?!=)|\.data\s*=(?!=)|\.data\.\w+\s*=(?!=)|\.style\.\w+\s*=(?!=)|\.expandParent\s*=(?!=)|\.clipboard\s*=(?!=)|\.capturingCanvas\s*=(?!=)/
    const offenders: string[] = []
    for (const dir of ['composables', 'components']) {
      for (const file of sourceFiles(dir)) {
        const source = readFileSync(path.join(repoRoot, file), 'utf8')
        const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
        if (MUTATION.test(code)) offenders.push(file)
      }
    }
    expect(offenders).toEqual([])
  })

  it('包内目录对齐文档模块拆分', () => {
    const required = [
      'packages/worker-flow/core/src/domain/graph',
      'packages/worker-flow/core/src/domain/variable/VariableResolver.ts',
      'packages/worker-flow/core/src/domain/variable/VariableReference.ts',
      'packages/worker-flow/core/src/domain/validation/GraphValidator.ts',
      'packages/worker-flow/core/src/domain/validation/NodeValidator.ts',
      'packages/worker-flow/core/src/domain/validation/EdgeValidator.ts',
      'packages/worker-flow/core/src/domain/history/index.ts',
      'packages/worker-flow/core/src/domain/variable/index.ts',
      'packages/worker-flow/core/src/domain/registry/nodeDescriptor.ts',
      'packages/worker-flow/core/src/domain/registry/index.ts',
      'packages/worker-flow/dsl/src/import.ts',
      'packages/worker-flow/dsl/src/export.ts',
      'packages/worker-flow/dsl/src/migrations.ts',
      'packages/worker-flow/editor/src/canvas/components/WorkflowCanvas.vue',
      'packages/worker-flow/editor/src/canvas/components/WorkflowEdge.vue',
      'packages/worker-flow/editor/src/canvas/composables/useCanvas.ts',
      'packages/worker-flow/nodes/src/ui/shells',
      'packages/worker-flow/nodes/src/definitions/start',
      'packages/worker-flow/nodes/src/definitions/llm',
      'packages/worker-flow/nodes/src/core/registry',
      'packages/worker-flow/nodes/src/ui/_base/schema/FormRenderer.vue',
      'packages/worker-flow/editor/src/components/workflow/chrome/sidebar/NodeInspector.vue',
      'packages/worker-flow/nodes/src/ui/_base/host/panel-host.ts',
      'packages/worker-flow/nodes/src/ui/_base/fields/components/TextField.vue',
      'packages/worker-flow/nodes/src/ui/_base/schema/formSchema.ts',
      'packages/worker-flow/nodes/src/ui/panels/SchemaDrivenPanel.vue',
      'packages/worker-flow/editor/src/stores/workflow/store.ts',
      'packages/worker-flow/editor/src/stores/workflow-meta/store.ts',
      'packages/worker-flow/editor/src/stores/ui/store.ts',
      'packages/worker-flow/editor/src/stores/history/store.ts',
      'packages/worker-flow/editor/src/composables/useWorkflow.ts',
      'packages/worker-flow/editor/src/composables/useNodeActions.ts',
      'packages/worker-flow/editor/src/composables/useAvailableVariables.ts',
      'packages/worker-flow/editor/src/composables/useUndoRedo.ts',
    ]
    const missing = required.filter((rel) => !existsSync(path.join(repoRoot, rel)))
    expect(missing).toEqual([])
  })

  it('@mg/worker-flow-canvas 包已删除，生产源码不得引用', () => {
    expect(existsSync(path.join(repoRoot, 'packages/worker-flow/canvas'))).toBe(false)
    const dirs = ['domain', 'types', 'stores', 'dsl', 'nodes', 'components', 'composables']
    const found = dirs.flatMap((dir) => violations(dir, importsCanvasPkg))
    expect(found).toEqual([])
  })

  it('nodes 生产代码不依赖 @mg/worker-flow-editor', () => {
    expect(violations('nodes', (s) => pkgPath(PKG.editor)(s))).toEqual([])
  })

  it('nodes/ui/_base kit 不依赖 @mg/worker-flow-editor', () => {
    expect(violations('nodes/ui/_base', (s) => pkgPath(PKG.editor)(s), true)).toEqual([])
  })

  it('@mg/worker-flow-forms 包已删除，生产源码不得引用', () => {
    expect(existsSync(path.join(repoRoot, 'packages/worker-flow/forms'))).toBe(false)
    const dirs = ['domain', 'types', 'stores', 'dsl', 'nodes', 'components', 'composables']
    const found = dirs.flatMap((dir) => violations(dir, importsFormsPkg, true))
    expect(found).toEqual([])
  })

  it('playground 只从 @mg/worker-flow-editor 接入，不直连其它包', () => {
    const files = ['apps/playground/src/main.ts', 'apps/playground/src/App.vue']
    const found: string[] = []
    for (const file of files) {
      for (const specifier of importsOf(file)) {
        if (specifier.startsWith('@mg/worker-flow-')) {
          if (specifier !== PKG.editor && !specifier.startsWith(`${PKG.editor}/`)) {
            found.push(`${file} -> ${specifier}`)
          }
        }
      }
    }
    expect(found).toEqual([])
  })
})

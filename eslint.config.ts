import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import vitest from '@vitest/eslint-plugin'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import importX from 'eslint-plugin-import-x'
import vue from 'eslint-plugin-vue'
import ts from 'typescript-eslint'

/**
 * 与 Prettier 排版职责冲突的 vue 规则一律关闭：换行、缩进、属性排列交给 Prettier，
 * ESLint 只管代码语义与架构约束。
 */
const prettierManagedVueRules = {
  'vue/max-attributes-per-line': 'off',
  'vue/singleline-html-element-content-newline': 'off',
  'vue/html-self-closing': 'off',
  'vue/html-indent': 'off',
  'vue/html-closing-bracket-newline': 'off',
  'vue/html-closing-bracket-spacing': 'off',
  'vue/attributes-order': 'off',
  'vue/first-attribute-linebreak': 'off',
} as const

export default defineConfig(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      'extracted/**',
      // compiler-sfc 用的空 stub，不是真实代码，不参与 lint
      'packages/worker-flow/stub.d.ts',
      // vite-env.d.ts 是 ambient shim；tsconfig 只用 files 纳入一份（*.vue 声明不能重复），
      // 其余刻意不在任何 project 内，projectService 也无需为它们建默认程序
      '**/vite-env.d.ts',
    ],
  },

  js.configs.recommended,
  ts.configs.strictTypeChecked,
  ts.configs.stylisticTypeChecked,
  vue.configs['flat/recommended'],

  // TS 文件：直接用 @typescript-eslint/parser + projectService 启用类型感知 lint
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        extraFileExtensions: ['.vue'],
      },
    },
  },

  /**
   * Vue 文件：parser 已由 vue.configs['flat/recommended'] 设为 vue-eslint-parser，
   * flat config 对 languageOptions 是逐键浅合并，因此这里只覆盖 parserOptions 即可，
   * 不必再直接 import vue-eslint-parser。
   *
   * 必须把 <script> 块转发给 TS parser，否则依赖类型信息的规则会报
   * "don't have parserOptions set to generate type information"。
   */
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: ts.parser,
        projectService: true,
        extraFileExtensions: ['.vue'],
      },
    },
  },

  {
    files: ['**/*.{ts,vue}'],
    plugins: { 'import-x': importX },
    settings: {
      // `@mg/*` 包名走 TS resolver（exports 指到 .ts 源码）
      'import-x/resolver-next': [
        createTypeScriptImportResolver({
          project: ['./tsconfig.app.json', './tsconfig.node.json'],
          alwaysTryTypes: true,
          noWarnOnMultipleProjects: true,
        }),
      ],
    },
    rules: {
      // TypeScript 自身已做未声明标识符检查，core 规则不认识 TS/DOM 全局会大量误报
      'no-undef': 'off',

      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],

      /**
       * 已清零，提升为 error 焊死闸门。
       *
       * 原先 13 处 `!` 全部是 `map.get(id)!` / `arr.at(-1)!`，且都不是「可能缺失」而是
       * 「先建表再用同一批 key 读回」的不变量。逐处补 null 分支会造出测试永远覆盖不到的
       * 死支路并拉低分支覆盖率，因此改为经 domain/invariant.ts 显式断言：
       * 语义不变，但假设被打破时在原地抛错而不是让 undefined 静默流向下游。
       */
      '@typescript-eslint/no-non-null-assertion': 'error',

      /**
       * 以下三条是 strictTypeChecked 的默认取向与本项目既有风格不一致，
       * 属于纯风格偏好，配成与代码库一致而非改 85+ 处代码。
       */
      // 项目统一用 type alias（含大量交叉/映射类型，interface 表达不了）
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/array-type': ['error', { default: 'array-simple' }],
      // 模板字符串里插数字/布尔是本项目拼 CSS 尺寸的主要方式（`${w}px`），不视为问题
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true, allowBoolean: true },
      ],
      // `@click="fn()"` 这类箭头简写返回 void 是 Vue 模板与事件回调的常态
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      // 该规则建议用 `!` 替代 as NonNullable<T>，与上面的 no-non-null-assertion 取向冲突
      '@typescript-eslint/non-nullable-type-assertion-style': 'off',

      /**
       * 已清零，提升为 error。
       *
       * 这条规则只有在类型如实描述运行时的前提下才有意义，因此清理它的过程实际是在修类型：
       * 61 处里 16 处源于「在 .map 回调里改 let 累加器」（TS 控制流分析不追踪回调内赋值，
       * 变量在使用处仍是字面量 false），18 处源于 noUncheckedIndexedAccess 未开启，
       * 14 处源于把不可信输入断言成完整结构（详见 ADR-0011 / 0012 / 0013）。
       *
       * 换言之：报「多余」的多数不是代码多余，而是类型在撒谎。遇到新告警请先怀疑类型。
       */
      '@typescript-eslint/no-unnecessary-condition': 'error',

      /**
       * 逐处审查了该规则报出的全部 17 处，结论是**没有一处应该改成 `??`**：
       *
       * - 字符串兜底（`data.url || '设置 URL'`、`data.text || data.desc`）依赖空串走兜底分支
       * - 数值兜底（`node.width || NODE_WIDTH`）依赖 0 走兜底分支
       * - `source.data.isInIteration || target.data.isInIteration` 是布尔逻辑或，
       *   改成 `??` 会直接算错（`false ?? true` 得 false，而此处需要 true）
       *
       * 三类的共同点是左操作数为 string / number / boolean，即「falsy 即视为缺省」是有意语义。
       * 因此用 ignorePrimitives 精确豁免这三种基础类型，规则对可空对象仍然生效——
       * 那才是 `??` 真正能防住问题的场景。
       */
      '@typescript-eslint/prefer-nullish-coalescing': [
        'error',
        { ignorePrimitives: { string: true, number: true, boolean: true } },
      ],

      /**
       * 关闭原因（实测结论，非偏好）：ESLint 的 TS program 不解析 SFC，且与
       * tsconfig.app.json 的 lib / types 组合存在差异，导致它判定为「多余」的断言
       * 在 vue-tsc 下实际是必需的。启用该规则的 --fix 后曾产出 4 处通不过
       * `vue-tsc -b` 的代码（LinkEditor / AssignerPanel / useWorkflowCanvas / organize）。
       * vue-tsc 是类型正确性的唯一权威，因此不让此规则参与决策。
       */
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',

      'import-x/no-cycle': ['error', { maxDepth: 4 }],

      'vue/component-api-style': ['error', ['script-setup']],
      'vue/block-order': ['error', { order: ['script', 'template', 'style'] }],
      'vue/define-macros-order': ['error', { order: ['defineProps', 'defineEmits'] }],
      /**
       * 内联多语句处理器（`@click="a(); b()"`）在 Prettier semi:false 下会被拆成多行
       * 并丢掉分号，导致 Vue 模板编译器解析失败——只有构建期才会暴露。
       * 这里直接在模板 AST 上拦住，强制抽成命名函数。
       */
      'vue/no-restricted-syntax': [
        'error',
        {
          selector: 'VOnExpression[body.length>1]',
          message: '事件处理器不要写多条语句，请抽成 <script setup> 里的命名函数',
        },
      ],
      // script-setup + TS 下可选 prop 天然可为 undefined，该规则在此项目里只产生噪音
      'vue/require-default-prop': 'off',
      // Vue 3 已无 filter 语法；该规则会把模板里的 TS 联合类型（`x as A | undefined`）误判为 filter
      'vue/no-deprecated-filter': 'off',
      ...prettierManagedVueRules,
    },
  },

  // Lexical 插件是无渲染组件（只有副作用，template 为空），vue/valid-template-root 不适用
  {
    files: ['packages/worker-flow/nodes/src/ui/note-editor/plugins/**/*.vue'],
    rules: { 'vue/valid-template-root': 'off' },
  },

  /**
   * 禁止再引用已删除的聚合 facade。`@mg/worker-flow-editor/stores/workflow` 现在是图持久态，可以引用。
   * 不引入 eslint-plugin-boundaries（06 分册已否决），用本规则 +
   * no-restricted-paths 的 store 内层 zones 收紧即可。
   *
   * 与下方 domain/types 块拆开，避免两条 `no-restricted-imports` 互相覆盖。
   */
  {
    files: ['packages/**/*.{ts,vue}', 'apps/**/*.{ts,vue}', 'tests/**/*.ts'],
    ignores: ['packages/worker-flow/core/src/domain/**', 'packages/worker-flow/core/src/types/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@mg/worker-flow-editor/stores/workflow-facade',
              message:
                '聚合 facade 已删除，图态用 useWorkflowStore，交互用 useCanvasStore / useUiStore',
            },
            {
              name: 'reka-ui',
              message: 'reka-ui 已移除，控件用 element-plus，画布浮层用 ElTooltip',
            },
            {
              name: 'shadcn-vue',
              message: 'shadcn-vue 已移除，控件用 element-plus（ADR-0041）',
            },
            {
              name: 'tailwindcss',
              message: 'Tailwind 已移除，布局用 scoped SCSS，控件用 element-plus',
            },
            {
              name: '@mg/worker-flow-editor/components/ui',
              message: 'src/components/ui 已删除，请用 element-plus',
            },
          ],
        },
      ],
    },
  },

  {
    files: [
      'packages/worker-flow/nodes/src/core/**/*.ts',
      'packages/worker-flow/nodes/src/definitions/*/index.ts',
      'packages/worker-flow/nodes/src/index.ts',
    ],
    ignores: [
      'packages/worker-flow/nodes/src/ui/**',
      'packages/worker-flow/nodes/src/core/test/**',
      '**/__tests__/**',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@mg/worker-flow-editor/stores/workflow-facade',
              message:
                '聚合 facade 已删除，图态用 useWorkflowStore，交互用 useCanvasStore / useUiStore',
            },
            {
              name: 'reka-ui',
              message: 'reka-ui 已移除，控件用 element-plus，画布浮层用 ElTooltip',
            },
            {
              name: 'shadcn-vue',
              message: 'shadcn-vue 已移除，控件用 element-plus（ADR-0041）',
            },
            {
              name: '@lucide/vue',
              message: '节点逻辑层只写 Lucide 导出名字符串，组件映射在 BlockIcon（ADR-0037）',
            },
          ],
        },
      ],
    },
  },

  /**
   * 节点定义按目录分册，每个目录里的面板一律叫 `Panel.vue`。
   */
  {
    files: [
      'packages/worker-flow/nodes/src/definitions/*/Panel.vue',
      'packages/worker-flow/editor/src/components/common/Ellipsis/index.vue',
    ],
    rules: { 'vue/multi-word-component-names': 'off' },
  },

  /**
   * vue-eslint-parser 对 `defineProps<T>()` 的类型还原会丢失可选性：
   * `active?: boolean` 在规则视角下变成 `boolean`，于是 `Boolean(props.active)`
   * 被误判为多余转换——而实际上它承担着 `undefined -> false` 的收窄职责，删掉会破坏类型。
   * 该规则依赖精确类型信息，在 SFC 内不可靠，只在 .ts 中启用。
   */
  {
    files: ['**/*.vue'],
    rules: { '@typescript-eslint/no-unnecessary-type-conversion': 'off' },
  },

  /**
   * 分层依赖铁律：components -> composables -> stores -> domain -> types
   *
   * domain 是纯函数层，它对节点规则的需求通过 domain/node-rules.ts 的 bindNodeRules()
   * 依赖注入满足，因此 domain 不得 import @mg/worker-flow-nodes。这条纪律是 215 个用例能在 node
   * 环境下亚秒级跑完的根本原因，必须由工具强制而非靠自觉。
   *
   * __tests__ 豁免：测试需要 import 注册表 / composables 做集成验证。生产规则的绑定
   * 由 `src/test/setup-logic.ts` 在每个用例前完成，测试文件不必再 import `@mg/worker-flow-nodes`。
   */
  {
    files: ['packages/**/*.{ts,vue}', 'apps/**/*.{ts,vue}'],
    ignores: ['**/__tests__/**'],
    rules: {
      'import-x/no-restricted-paths': [
        'error',
        {
          basePath: import.meta.dirname,
          zones: [
            {
              target: './packages/worker-flow/core/src/domain',
              from: [
                './packages/worker-flow/editor',
                './packages/worker-flow/nodes',
                './packages/worker-flow/forms',
              ],
              message: 'domain 是纯函数层，不得依赖上层；节点规则请通过 bindNodeRules() 注入',
            },
            {
              target: './packages/worker-flow/core/src/types',
              from: [
                './packages/worker-flow/core/src/domain',
                './packages/worker-flow/editor',
                './packages/worker-flow/nodes',
                './packages/worker-flow/forms',
                './packages/worker-flow/dsl',
              ],
              message: 'types 是最底层类型契约，不得依赖任何实现层',
            },
            {
              target: './packages/worker-flow/editor/src/stores',
              from: [
                './packages/worker-flow/editor/src/components',
                './packages/worker-flow/editor/src/composables',
                './packages/worker-flow/forms',
              ],
              message: 'store 不得反向依赖编排层与组件层',
            },
            {
              target: './packages/worker-flow/dsl',
              from: [
                './packages/worker-flow/editor',
                './packages/worker-flow/forms',
                './packages/worker-flow/nodes',
              ],
              message: 'dsl 只做序列化，仅可依赖 core',
            },
            {
              target: './packages/worker-flow/editor/src/stores/workflow.ts',
              from: [
                './packages/worker-flow/editor/src/stores/chrome.ts',
                './packages/worker-flow/editor/src/stores/chrome-session.ts',
                './packages/worker-flow/editor/src/stores/canvas.ts',
                './packages/worker-flow/editor/src/stores/ui.ts',
                './packages/worker-flow/editor/src/stores/history.ts',
                './packages/worker-flow/editor/src/stores/validation.ts',
              ],
              message: 'workflow 是图持久态，不得依赖 canvas / ui / history / validation',
            },
            {
              target: './packages/worker-flow/editor/src/stores/workflow-meta.ts',
              from: [
                './packages/worker-flow/editor/src/stores/chrome.ts',
                './packages/worker-flow/editor/src/stores/chrome-session.ts',
                './packages/worker-flow/editor/src/stores/history.ts',
              ],
              message: 'workflow-meta 不得依赖 chrome / history',
            },
            {
              target: './packages/worker-flow/editor/src/stores/validation.ts',
              from: [
                './packages/worker-flow/editor/src/stores/chrome.ts',
                './packages/worker-flow/editor/src/stores/chrome-session.ts',
                './packages/worker-flow/editor/src/stores/history.ts',
                './packages/worker-flow/editor/src/stores/workflow-meta.ts',
              ],
              message: 'validation 只从图派生，不得依赖 chrome / history / workflow-meta',
            },
            {
              target: [
                './packages/worker-flow/editor/src/stores/chrome.ts',
                './packages/worker-flow/editor/src/stores/chrome-session.ts',
              ],
              from: [
                './packages/worker-flow/editor/src/stores/history.ts',
                './packages/worker-flow/editor/src/stores/workflow-meta.ts',
              ],
              message: 'chrome 不得依赖 history / workflow-meta',
            },
            {
              target: './packages/worker-flow/nodes/src',
              from: './packages/worker-flow/editor',
              message: 'nodes 生产代码不得依赖 editor；请 inject core/domain/ports 契约',
            },
            {
              target: './packages/worker-flow/forms/src',
              from: './packages/worker-flow/editor',
              message: 'forms 不得依赖 editor；请走 PanelHost inject 契约',
            },
          ],
        },
      ],
    },
  },

  {
    files: [
      'packages/worker-flow/core/src/domain/**/*.ts',
      'packages/worker-flow/core/src/types/**/*.ts',
    ],
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'vue', message: 'domain / types 层必须与框架解耦' },
            { name: 'pinia', message: 'domain / types 层必须与框架解耦' },
            {
              name: '@mg/worker-flow-editor/stores/workflow',
              message: 'domain / types 层不得依赖 Pinia store',
            },
          ],
          patterns: [
            { group: ['@vue-flow/*'], message: 'domain / types 层不得依赖画布库' },
            { group: ['vue', 'vue/*'], message: 'domain / types 层必须与框架解耦' },
          ],
        },
      ],
    },
  },

  {
    files: ['**/__tests__/**/*.ts', 'tests/**/*.ts'],
    ...vitest.configs.recommended,
    rules: {
      ...vitest.configs.recommended.rules,
      '@typescript-eslint/no-non-null-assertion': 'off',
      /**
       * 类型契约测试用 `void data.illegalField` 在 @ts-expect-error 下求值非法字段访问，
       * 规则只放行 call/thenable，会对该惯用法误报。
       */
      '@typescript-eslint/no-meaningless-void-operator': 'off',
      /**
       * expectTypeOf 也是断言函数，只是断言在编译期成立、运行时被擦除。
       * 规则默认只认 expect，会把纯类型契约测试整体判成「没有断言」。
       */
      'vitest/expect-expect': ['error', { assertFunctionNames: ['expect', 'expectTypeOf'] }],
    },
  },
)

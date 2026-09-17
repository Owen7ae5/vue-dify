import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

/**
 * 双环境隔离：逻辑层留在 node 环境（亚秒级），组件测试单独走 happy-dom。
 * 用 `*.dom.test.ts` 命名区分，避免为了两种环境去搬动既有测试文件。
 */
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'logic',
          environment: 'node',
          include: [
            'packages/worker-flow/*/src/**/__tests__/**/*.test.ts',
            'tests/**/*.test.ts',
            'apps/playground/src/**/__tests__/**/*.test.ts',
          ],
          exclude: ['**/*.dom.test.ts'],
          setupFiles: [
            './packages/worker-flow/core/src/test/setup-logic.ts',
            './packages/worker-flow/nodes/src/core/test/setup-node-rules.ts',
          ],
        },
      },
      {
        plugins: [vue()],
        test: {
          name: 'components',
          environment: 'happy-dom',
          include: ['packages/worker-flow/*/src/**/__tests__/**/*.dom.test.ts'],
          setupFiles: [
            './packages/worker-flow/core/src/test/setup-logic.ts',
            './packages/worker-flow/nodes/src/core/test/setup-node-rules.ts',
          ],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary', 'html'],
      reportsDirectory: './coverage',
      include: ['packages/worker-flow/*/src/**/*.ts'],
      exclude: [
        '**/__tests__/**',
        'packages/worker-flow/core/src/test/**',
        'packages/worker-flow/core/src/types/**',
        '**/*.d.ts',
      ],
      /**
       * 门禁只施加于纯逻辑目录，不为覆盖率而写组件测试。
       * 阈值不降：只允许上调。
       */
      thresholds: {
        'packages/worker-flow/core/src/domain/**/*.ts': { lines: 94, branches: 77, functions: 94 },
        'packages/worker-flow/dsl/src/**/*.ts': { lines: 97, branches: 84, functions: 100 },
      },
    },
  },
})

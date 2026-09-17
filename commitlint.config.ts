import type { UserConfig } from '@commitlint/types'

/**
 * Conventional Commits，额外约定了与重构方案对应的 scope，
 * 便于按分层维度筛选提交历史。
 */
const config: UserConfig = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      1,
      'always',
      [
        'nodes',
        'stores',
        'domain',
        'composables',
        'components',
        'types',
        'dsl',
        'perf',
        'test',
        'build',
        'lint',
        'docs',
        'deps',
      ],
    ],
    'subject-case': [0],
    'header-max-length': [2, 'always', 100],
  },
}

export default config

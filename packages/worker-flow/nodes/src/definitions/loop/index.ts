import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, ErrorHandleMode } from '@mg/worker-flow-core/types/workflow'
import type { IfElseCondition } from '@mg/worker-flow-core/types/workflow'

function incompleteBreak(conditions: IfElseCondition[] | undefined) {
  return (conditions ?? []).some(
    (cond) => !(cond.variable_selector[0] && cond.variable_selector[1] && cond.comparison_operator),
  )
}

export default defineNode({
  type: BlockEnum.Loop,
  order: 160,
  kind: 'container',
  meta: {
    title: '循环',
    description: '在容器内重复执行',
    color: '#6172f3',
    group: 'container',
    hint: '在容器内重复执行内部节点',
    icon: 'RefreshCw',
  },
  rules: { inPalette: true, nextable: true },
  defaults: () => ({
    loop_count: 10,
    break_conditions: [],
    logical_operator: 'and' as const,
    loop_variables: [],
    error_handle_mode: ErrorHandleMode.terminated,
  }),
  preview: (data) => ({
    kind: 'text',
    text: `最多 ${data.loop_count ?? 10} 次`,
  }),
  validate: (data) => {
    const issues: Array<{ level: 'error'; field: string; message: string }> = []
    const count = data.loop_count
    if (count == null || !Number.isInteger(count) || count < 1) {
      issues.push({
        level: 'error',
        field: 'loop_count',
        message: '请设置至少 1 次的循环次数',
      })
    }
    if (incompleteBreak(data.break_conditions)) {
      issues.push({ level: 'error', field: 'break_conditions', message: '退出条件不完整' })
    }
    return issues
  },
  panel: () => import('./Panel.vue'),
})

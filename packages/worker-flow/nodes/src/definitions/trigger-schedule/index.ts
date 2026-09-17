import { requireText } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import { triggerScheduleFormSchema } from '@mg/worker-flow-nodes/core/form-schemas'

export default defineNode({
  type: BlockEnum.TriggerSchedule,
  order: 2,
  kind: 'base',
  meta: {
    title: '定时触发',
    description: '按 Cron 或可视化规则拉起工作流',
    color: '#296dff',
    group: 'trigger',
    icon: 'Clock',
  },
  rules: { inPalette: true, isEntry: true, noIncoming: true },
  defaults: () => ({
    mode: 'cron' as const,
    cron_expression: '0 8 * * *',
    timezone: 'Asia/Shanghai',
  }),
  outputVars: () => [
    { variable: 'trigger_time', type: VarType.number },
    { variable: 'execution_id', type: VarType.string },
  ],
  preview: (data) => ({ kind: 'text', text: data.cron_expression || '设置定时' }),
  validate: (data) =>
    data.mode === 'cron' ? requireText(data.cron_expression, 'cron_expression', '请填写 Cron') : [],
  formSchema: triggerScheduleFormSchema,
})

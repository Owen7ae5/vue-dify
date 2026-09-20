import { requireText } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.AgentV2,
  order: 32,
  kind: 'base',
  meta: {
    title: 'Agent v2',
    description: '多智能体 Roster / 内联快照',
    color: '#6172f3',
    group: 'default',
    icon: 'Users',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    agent_node_kind: 'dify_agent' as const,
    version: '2' as const,
    agent_binding: { binding_type: 'roster_agent' as const, agent_id: '', current_snapshot_id: '' },
    agent_task: '',
    agent_declared_outputs: [],
  }),
  outputVars: (data) => [
    { variable: 'text', type: VarType.string },
    ...(data.agent_declared_outputs ?? []).map((item) => ({
      variable: item.name,
      type: item.type as VarType,
    })),
  ],
  preview: (data) => ({ kind: 'text', text: data.agent_task || '设置 Agent 任务' }),
  validate: (data) => requireText(data.agent_task, 'agent_task', '请填写任务描述'),
  panel: () => import('./Panel.vue'),
})

import { EXAMPLE_DSL } from '@mg/worker-flow-dsl'
import { AppMode } from '@mg/worker-flow-editor'
import fullNodeYaml from './yml/fullNode.yml?raw'
import noteYaml from './yml/note.yml?raw'
import csIntentYaml from './yml/cs-intent-chatflow.yml?raw'
import contractReviewYaml from './yml/contract-review.yml?raw'
import contentFactoryYaml from './yml/content-factory.yml?raw'
import opsAlertYaml from './yml/ops-alert-dispatch.yml?raw'
import toolLongVideoSearch200910BakYaml from './yml/TOOL-长视频搜索工具-2.0-0910-bak.yml?raw'
import agentMatchScheduleV262QwenYaml from './yml/agent_match_schedule_v262_qwen.yml?raw'
import perfTestYaml from './yml/性能测试.yml?raw'
import catalogWorkflowYaml from './yml/catalog-workflow.yml?raw'
import catalogChatflowYaml from './yml/catalog-chatflow.yml?raw'
export type WorkflowTemplate = {
  id: string
  name: string
  desc: string
  mode: AppMode
  yaml: string
}

/** playground 本地 DSL 模版菜单。 */
export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: 'example',
    name: '基础示例',
    desc: 'Start → LLM → End',
    mode: AppMode.Workflow,
    yaml: EXAMPLE_DSL,
  },
  {
    id: 'cs-intent',
    name: '智能客服意图分流',
    desc: '分类器分流：账单检索 / 工单查询 / 投诉',
    mode: AppMode.AdvancedChat,
    yaml: csIntentYaml,
  },
  {
    id: 'contract-review',
    name: '合同风险审查审批',
    desc: '解析条款、迭代审查、人工审批',
    mode: AppMode.Workflow,
    yaml: contractReviewYaml,
  },
  {
    id: 'content-factory',
    name: '多渠道内容生产车间',
    desc: '检索大纲、长文短讯、润色指标',
    mode: AppMode.Workflow,
    yaml: contentFactoryYaml,
  },
  {
    id: 'ops-alert',
    name: '运维告警闭环处置',
    desc: 'Webhook 分级、Agent 诊断、轮询恢复',
    mode: AppMode.Workflow,
    yaml: opsAlertYaml,
  },
  {
    id: 'full-node',
    name: '企业级合规问答',
    desc: '知识检索、严格度分支、指标统计',
    mode: AppMode.Workflow,
    yaml: fullNodeYaml,
  },
  {
    id: 'note',
    name: 'Chatflow 便签入门',
    desc: '带画布说明的基础聊天流',
    mode: AppMode.AdvancedChat,
    yaml: noteYaml,
  },
  {
    id: 'tool-long-video-search-2-0-0910-bak',
    name: '长视频搜索工具',
    desc: '长视频搜索工具-2.0-0910-bak',
    mode: AppMode.Workflow,
    yaml: toolLongVideoSearch200910BakYaml,
  },
  {
    id: 'agent-match-schedule-v262-qwen',
    name: '体育赛事Agent',
    desc: '体育赛事Agent-R-2.6.3.0909-dev-qwen',
    mode: AppMode.AdvancedChat,
    yaml: agentMatchScheduleV262QwenYaml,
  },
  {
    id: 'perf-test',
    name: '性能测试',
    desc: '体育赛事Agent + 长视频搜索工具合并图（235 节点）',
    mode: AppMode.AdvancedChat,
    yaml: perfTestYaml,
  },
  {
    id: 'catalog-workflow',
    name: '全量节点目录 (Workflow)',
    desc: '包含 25 个 Workflow 可添加节点的网格目录',
    mode: AppMode.Workflow,
    yaml: catalogWorkflowYaml,
  },
  {
    id: 'catalog-chatflow',
    name: '全量节点目录 (Chatflow)',
    desc: '包含 25 个 Chatflow 可添加节点的网格目录',
    mode: AppMode.AdvancedChat,
    yaml: catalogChatflowYaml,
  },
]

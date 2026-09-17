import { AppMode } from '@mg/worker-flow-core/types/workflow'
import type { VarType } from '@mg/worker-flow-core/types/workflow'

export type SystemVarRow = {
  name: string
  value_type: VarType
  description: string
}

/** 对齐 Dify global-variable-panel 展示集（不含 query/files）。 */
const SHARED: SystemVarRow[] = [
  { name: 'user_id', value_type: 'string', description: '用户 ID' },
  { name: 'app_id', value_type: 'string', description: '应用 ID' },
  { name: 'workflow_id', value_type: 'string', description: '工作流 ID' },
  { name: 'workflow_run_id', value_type: 'string', description: '工作流运行 ID' },
]

const CHAT_ONLY: SystemVarRow[] = [
  { name: 'conversation_id', value_type: 'string', description: '会话 ID' },
  { name: 'dialogue_count', value_type: 'number', description: '对话轮次' },
]

const WORKFLOW_ONLY: SystemVarRow[] = [
  { name: 'timestamp', value_type: 'number', description: '触发时间戳' },
]

export function systemVarCatalog(appMode: AppMode): SystemVarRow[] {
  if (appMode === AppMode.AdvancedChat) return [...CHAT_ONLY, ...SHARED]
  return [...SHARED, ...WORKFLOW_ONLY]
}

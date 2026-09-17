import { CHAT_SYS_VARS, SYS_VARS } from '@mg/worker-flow-core/constants/workflow'
import { AppMode, VarType } from '@mg/worker-flow-core/types/workflow'
import { createVariableResolver, filterVarsByType } from '@mg/worker-flow-core/domain/variable'
import type { GraphSession } from './session'

/**
 * 视图查询命令：变量、上游输出等只读计算。
 */
export function createViewCommands(session: GraphSession) {
  const { liveGraph, meta, rules } = session
  const resolver = createVariableResolver(rules)

  function getUpstreamVars(nodeId: string, expected?: VarType) {
    const fromGraph = resolver.resolve(liveGraph(), nodeId)
    const extras = [
      {
        nodeId: 'sys',
        title: '系统变量',
        vars: [...SYS_VARS, ...(meta.appMode === AppMode.AdvancedChat ? CHAT_SYS_VARS : [])].map(
          (item) => ({ variable: item.variable, type: item.type }),
        ),
      },
      {
        nodeId: 'env',
        title: '环境变量',
        vars: meta.environmentVariables.map((item) => ({
          variable: item.name,
          type: item.value_type === 'llm' ? VarType.string : item.value_type,
        })),
      },
    ]
    if (meta.appMode === AppMode.AdvancedChat) {
      extras.push({
        nodeId: 'conversation',
        title: '会话变量',
        vars: meta.conversationVariables.map((item) => ({
          variable: item.name,
          type: item.value_type === 'llm' ? VarType.string : item.value_type,
        })),
      })
    }
    const groups = [...fromGraph, ...extras.filter((item) => item.vars.length)]
    return expected ? filterVarsByType(groups, expected) : groups
  }

  return { getUpstreamVars }
}

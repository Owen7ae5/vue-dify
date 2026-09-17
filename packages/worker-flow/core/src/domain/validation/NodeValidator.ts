import { validateNodeData, type NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import type { CommonNodeType } from '@mg/worker-flow-core/types/workflow'
import type { Issue } from './types'

/** 节点配置错误。规则在 node-rules / 各定义的 `validate`，这里只套上 nodeId 和 `node-config`。 */
export function validateNode(data: CommonNodeType, nodeId: string, rules?: NodeRules): Issue[] {
  return validateNodeData(data, rules).map((item) => {
    const issue: Issue = {
      code: 'node-config',
      level: item.level,
      nodeId,
      message: item.message,
    }
    if (item.field) issue.field = item.field
    return issue
  })
}

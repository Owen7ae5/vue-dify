export const ISSUE_CODES = [
  'missing-start',
  'isolated-node',
  'end-unreachable',
  'cycle',
  'empty-container',
  'unconnected-handle',
  'invalid-var-ref',
  'var-type-mismatch',
  'node-config',
] as const

export type IssueCode = (typeof ISSUE_CODES)[number]

export type IssueLevel = 'error' | 'warning'

/** 节点自身的配置错误。连线合法性由 domain/graph/connect.ts 负责，不在此列。 */
export type NodeIssue = {
  level: IssueLevel
  /** 对应面板里的字段名，用于把提示定位到具体输入框 */
  field?: string
  message: string
}

export type Issue = {
  level: IssueLevel
  /** 关联的节点 id，图级问题为 null */
  nodeId: string | null
  /** 节点内的字段路径或 handle id，用于面板高亮 */
  field?: string
  code: IssueCode
  message: string
}

export type ValidationResult = {
  issues: Issue[]
  errors: number
  warnings: number
}

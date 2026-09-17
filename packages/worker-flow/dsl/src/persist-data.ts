/** 画布 / 派生字段。PersistentGraph 写进 DSL 的 node data 不含这些键。 */
export const CANVAS_NODE_DATA_KEYS = [
  'selected',
  '_runningStatus',
  'isInIteration',
  'isInLoop',
  'iteration_id',
  'loop_id',
] as const

export function omitCanvasNodeData(data: Record<string, unknown>): Record<string, unknown> {
  const skip = new Set<string>(CANVAS_NODE_DATA_KEYS)
  const next: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data)) {
    if (skip.has(key)) continue
    next[key] = value
  }
  return next
}

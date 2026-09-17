export type VariableReference = {
  type: 'variable'
  nodeId: string
  variable: string
}

export function toVariableReference(nodeId: string, variable: string): VariableReference {
  return { type: 'variable', nodeId, variable }
}

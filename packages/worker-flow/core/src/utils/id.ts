let seq = 0

export function createNodeId(): string {
  seq += 1
  return `${Date.now()}${seq}`
}

export function createEdgeId(
  source: string,
  sourceHandle: string,
  target: string,
  targetHandle: string,
): string {
  return `${source}-${sourceHandle}-${target}-${targetHandle}`
}

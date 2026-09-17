const TEMPLATE_REF = /\{\{#([^.{}#]+)\.([^#]+)#\}\}/g

function scrubString(value: string, removed: ReadonlySet<string>): string {
  return value.replace(TEMPLATE_REF, (full, nodeId: string) => (removed.has(nodeId) ? '' : full))
}

function isSelectorTuple(value: unknown): value is [string, string] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === 'string' &&
    typeof value[1] === 'string'
  )
}

/** 删除节点后清掉下游里指向它的模板引用和 selector 元组。 */
export function scrubDeletedRefs(value: unknown, removed: ReadonlySet<string>): unknown {
  if (typeof value === 'string') return scrubString(value, removed)
  if (isSelectorTuple(value)) return removed.has(value[0]) ? [] : value
  if (Array.isArray(value)) return value.map((item) => scrubDeletedRefs(item, removed))
  if (value && typeof value === 'object') {
    const next: Record<string, unknown> = {}
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      next[key] = scrubDeletedRefs(nested, removed)
    }
    return next
  }
  return value
}

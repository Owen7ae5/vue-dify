import { DSL_VERSION } from '@mg/worker-flow-core/constants/workflow'

/** 旧 YAML 没有 `version` 时视为 v1，再走到当前 Dify 格式版。 */
export const DSL_V1 = '1'

type Migration = {
  from: string
  to: string
  migrate: (dsl: Record<string, unknown>) => Record<string, unknown>
}

const MIGRATIONS: Migration[] = [
  {
    from: DSL_V1,
    to: DSL_VERSION,
    migrate: (dsl) => ({ ...dsl, version: DSL_VERSION }),
  },
]

export function resolveDslVersion(raw: Record<string, unknown>): string {
  return typeof raw.version === 'string' && raw.version.trim() ? raw.version : DSL_V1
}

export function migrateDslDocument(raw: Record<string, unknown>): Record<string, unknown> {
  let current = { ...raw }
  let version = resolveDslVersion(current)
  const seen = new Set<string>()
  while (version !== DSL_VERSION) {
    if (seen.has(version)) break
    seen.add(version)
    const step = MIGRATIONS.find((item) => item.from === version)
    if (!step) {
      current = { ...current, version: DSL_VERSION }
      break
    }
    current = step.migrate(current)
    current.version = step.to
    version = step.to
  }
  return current
}

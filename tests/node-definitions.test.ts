import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * 节点分册后的目录约定。
 *
 * 这条替换了原先解析 `catalog.ts` 的 `panel-registration.test.ts`——中心注册表已经不存在了。
 * 守的不变量没变，只是换了载体：
 *
 * 1. 目录名 = `BlockEnum` 的值。搬迁时我把 `DocExtractor` 建成了 `doc-extractor/`，
 *    而它的值是 `document-extractor`，于是同一个节点有了两套名字。这条挡住它。
 * 2. `Panel.vue` 的存在与 `index.ts` 里的 `panel:` 声明必须互为充要条件。
 * 3. 面板声明的服务类型必须包含注册它的节点。`start` 与 `start-placeholder` 共用
 *    `InputVarsField.vue`，漏声明会让面板在其中一个节点上空白且提交时抛错——
 *    这个 bug 真实发生过。
 */

const repoRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..')
const definitionsDir = path.join(repoRoot, 'packages/worker-flow/nodes/src/definitions')
const SKIP_NODE_DIRS = new Set()

/** 从 workflow.ts 的字面量里取 BlockEnum 的键值对，避免在 tests/ 里依赖路径别名 */
function blockEnumValues(): Map<string, string> {
  const source = readFileSync(
    path.join(repoRoot, 'packages/worker-flow/core/src/types/workflow.ts'),
    'utf8',
  )
  const body = /export const BlockEnum = \{([\s\S]*?)\n\} as const/.exec(source)?.[1] ?? ''
  const map = new Map<string, string>()
  for (const match of body.matchAll(/^\s*(\w+):\s*'([^']+)',/gm)) map.set(match[1]!, match[2]!)
  return map
}

const ENUM = blockEnumValues()

const dirs = readdirSync(definitionsDir, { withFileTypes: true })
  .filter(
    (entry) =>
      entry.isDirectory() && !entry.name.startsWith('__') && !SKIP_NODE_DIRS.has(entry.name),
  )
  .map((entry) => entry.name)

type Definition = {
  dir: string
  typeKey: string
  hasPanelDecl: boolean
  hasPanelFile: boolean
  panelPath: string
}

const definitions: Definition[] = dirs.map((dir) => {
  const source = readFileSync(path.join(definitionsDir, dir, 'index.ts'), 'utf8')
  const panelPath = path.join(definitionsDir, dir, 'Panel.vue')
  return {
    dir,
    typeKey: /type:\s*BlockEnum\.(\w+)/.exec(source)?.[1] ?? '',
    hasPanelDecl: /panel:\s*\(\)\s*=>\s*import\('\.\/Panel\.vue'\)/.test(source),
    hasPanelFile: existsSync(panelPath),
    panelPath,
  }
})

/**
 * 取面板声明的服务类型。两个入口都算：`usePanelCommit` / 旧名 `useNodePanelCommit`
 * 用于可提交的面板，`useNodeData` 用于只读面板。
 *
 * 薄壳面板自己不调这两个，而是渲染一个共享字段组件，所以找不到时跟进它唯一的
 * 组件 import 再找一层。返回空数组表示这个面板不读节点数据（循环节点的面板），
 * 「该不该读」由 `panel-contract.dom.test.ts` 从运行期判定。
 */
function servedTypes(panelPath: string): string[] {
  const source = readFileSync(panelPath, 'utf8')
  const direct = /use(?:PanelCommit|NodePanelCommit|NodeData)\(([^)]*)\)/.exec(source)
  if (direct) return [...direct[1]!.matchAll(/BlockEnum\.(\w+)/g)].map((m) => m[1]!)

  const imported = [...source.matchAll(/^import \w+ from '([^']+\.vue)'/gm)].map((m) => m[1]!)
  if (imported.length !== 1) return []

  const spec = imported[0]!
  const formsPref = '@mg/worker-flow-forms/'
  const target = spec.startsWith(formsPref)
    ? path.join(repoRoot, 'packages/worker-flow/forms/src', spec.slice(formsPref.length))
    : spec.startsWith('@mg/worker-flow-')
      ? (() => {
          const match = /^@mg\/worker-flow-(\w+)\/(.*)$/.exec(spec)
          return match
            ? path.join(repoRoot, 'packages/worker-flow', match[1]!, 'src', match[2]!)
            : ''
        })()
      : path.resolve(path.dirname(panelPath), spec)
  return target && existsSync(target) ? servedTypes(target) : []
}

describe('节点定义目录约定', () => {
  it('解析到 32 个节点目录与完整的 BlockEnum 映射（防止断言空跑）', () => {
    expect(definitions).toHaveLength(32)
    expect(ENUM.size).toBeGreaterThan(32)
    expect(definitions.every((def) => def.typeKey !== '')).toBe(true)
  })

  it('目录名与 BlockEnum 的值一致', () => {
    const mismatches = definitions
      .filter((def) => ENUM.get(def.typeKey) !== def.dir)
      .map((def) => `${def.dir}/ 注册的是 ${def.typeKey}（值为 ${ENUM.get(def.typeKey)}）`)
    expect(mismatches).toEqual([])
  })

  it('order 唯一，且与目录数一致', () => {
    const orders = dirs.map(
      (dir) =>
        /order:\s*(\d+)/.exec(
          readFileSync(path.join(definitionsDir, dir, 'index.ts'), 'utf8'),
        )?.[1],
    )
    expect(orders.every((order) => order !== undefined)).toBe(true)
    expect(new Set(orders).size).toBe(dirs.length)
  })

  it('Panel.vue 的存在与 panel: 声明互为充要条件', () => {
    const mismatches = definitions
      .filter((def) => def.hasPanelDecl !== def.hasPanelFile)
      .map(
        (def) =>
          `${def.dir}/：文件${def.hasPanelFile ? '存在' : '缺失'}，声明${def.hasPanelDecl ? '存在' : '缺失'}`,
      )
    expect(mismatches).toEqual([])
  })

  it('面板声明的服务类型包含注册它的节点', () => {
    const withPanel = definitions.filter((item) => item.hasPanelFile)
    const declaring = withPanel
      .map((def) => ({ def, served: servedTypes(def.panelPath) }))
      .filter((item) => item.served.length > 0)

    expect(withPanel).toHaveLength(21)
    expect(declaring).toHaveLength(21)

    const problems = declaring
      .filter((item) => !item.served.includes(item.def.typeKey))
      .map(
        (item) =>
          `${item.def.dir}/Panel.vue 只服务 [${item.served.join(', ')}]，缺 ${item.def.typeKey}`,
      )
    expect(problems).toEqual([])
  })
})

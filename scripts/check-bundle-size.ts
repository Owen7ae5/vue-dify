import { gzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * 首屏 JS 体积预算检查。
 *
 * 「首屏」的定义取自构建产物本身，而不是人工维护的清单：解析 dist/index.html 中
 * <script src> 与 <link rel="modulepreload"> 引用的 chunk。这样一旦某个模块从按需
 * 加载退化为进入关键路径（例如给组件加了静态 import），它会自动被计入并触发超预算。
 */

type Budget = {
  totalGzipKb: number
  perChunkGzipKb: Record<string, number>
}

const repoRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..')
const distDir = path.join(repoRoot, 'dist')

function readBudget(): Budget {
  const raw = readFileSync(path.join(repoRoot, 'scripts/bundle-budget.json'), 'utf8')
  return JSON.parse(raw) as Budget
}

function entryChunks(): string[] {
  const html = readFileSync(path.join(distDir, 'index.html'), 'utf8')
  const found = new Set<string>()
  for (const match of html.matchAll(/(?:src|href)="([^"]+\.js)"/g)) {
    const href = match[1]
    if (href) found.add(href.replace(/^\//, ''))
  }
  return [...found].sort()
}

function gzipKb(assetPath: string): number {
  const bytes = readFileSync(path.join(distDir, assetPath))
  return gzipSync(bytes).byteLength / 1024
}

/**
 * 把产物文件名对到预算键，例如 `assets/note-editor-DdmqMzJn.js` -> `note-editor`。
 *
 * 不去剥 hash：Vite 用的是 base64url，hash 里可能出现 `-` 与 `_`（例如 `Cr-E9pkX`），
 * 任何「按分隔符截断」的规则都会在这种 hash 上失效，而失效的表现是该 chunk 静默地
 * 不再被任何预算约束——正是预算最该防住的那种无声退化。
 *
 * 改为反向匹配：拿预算键去认领产物。取最长匹配，避免 `note` 抢走 `note-editor` 的产物。
 */
function budgetKeyOf(assetPath: string, keys: readonly string[]): string | undefined {
  const file = path.basename(assetPath, '.js')
  return keys
    .filter((key) => file === key || file.startsWith(`${key}-`))
    .sort((a, b) => b.length - a.length)[0]
}

function main() {
  const budget = readBudget()
  const chunks = entryChunks()

  if (!chunks.length) {
    console.error('未能从 dist/index.html 解析出任何 JS chunk，请先执行 pnpm build')
    process.exit(1)
  }

  const failures: string[] = []
  const keys = Object.keys(budget.perChunkGzipKb)
  const claimed = new Set<string>()
  let total = 0

  console.log('首屏 JS chunk（gzip）：')
  for (const asset of chunks) {
    const size = gzipKb(asset)
    const key = budgetKeyOf(asset, keys)
    const name = key ?? path.basename(asset, '.js')
    total += size

    const limit = key === undefined ? undefined : budget.perChunkGzipKb[key]
    const verdict =
      limit === undefined ? ' （无预算）' : size > limit ? ` 超出上限 ${limit} KB` : ` / ${limit}`
    console.log(`  ${name.padEnd(20)} ${size.toFixed(2).padStart(8)} KB${verdict}`)

    if (key !== undefined) claimed.add(key)
    if (limit !== undefined && size > limit) {
      failures.push(`chunk "${name}" 为 ${size.toFixed(2)} KB，超出上限 ${limit} KB`)
    }
  }

  console.log(`  ${'合计'.padEnd(19)} ${total.toFixed(2).padStart(8)} KB / ${budget.totalGzipKb}`)

  // 认领不到产物的预算键说明该 chunk 改名或消失了，此时预算已不起作用。
  // 不报错的话，一条失效的预算会一直显示为「通过」。
  for (const key of keys) {
    if (!claimed.has(key)) {
      failures.push(`预算键 "${key}" 没有匹配到任何首屏 chunk，该预算已失效`)
    }
  }

  if (total > budget.totalGzipKb) {
    failures.push(`首屏合计 ${total.toFixed(2)} KB，超出预算 ${budget.totalGzipKb} KB`)
  }

  if (failures.length) {
    console.error('\n体积预算未通过：')
    for (const failure of failures) console.error(`  - ${failure}`)
    console.error(
      '\n若为有意的体积增长，请在 scripts/bundle-budget.json 中调整预算并在 PR 中说明理由。',
    )
    process.exit(1)
  }

  console.log('\n体积预算通过。')
}

main()

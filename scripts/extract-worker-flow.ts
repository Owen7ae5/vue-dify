import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * 抽离 packages/worker-flow 供外部项目接入：把目录原样复制出去，
 * 剔除 node_modules 与全部测试内容（__tests__/、*.test.*、*.spec.*、
 * core/src/test 里的 vitest setup 与 fixtures）。不做编译与打包。
 *
 * 用法：pnpm extract [--npm] [输出目录]   默认输出到 <repo>/extracted/worker-flow
 *   --npm  宿主用 npm（workspace:* 是 pnpm 协议，npm 不认），把子包里的
 *          workspace:* 改写成 *
 */

const repoRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..')
const sourceDir = path.join(repoRoot, 'packages/worker-flow')
const args = process.argv.slice(2)
const npmMode = args.includes('--npm')
const outputDir = path.resolve(
  args.find((a) => !a.startsWith('--')) ?? path.join(repoRoot, 'extracted/worker-flow'),
)

// ponytail: 目录名黑名单是启发式，若将来有名为 test/fixtures 的生产目录需放行。
const excludedDirs = new Set([
  'node_modules',
  '__tests__',
  'test',
  'tests',
  'fixtures',
  'coverage',
  'dist',
  'docs',
])

function isExcluded(src: string): boolean {
  const name = path.basename(src)
  if (name === '.DS_Store' || name.includes('.test.') || name.includes('.spec.')) return true
  if (path.extname(name) === '.md') return true
  return statSync(src).isDirectory() && excludedDirs.has(name)
}

function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const p = path.join(dir, entry)
    if (statSync(p).isDirectory()) yield* walk(p)
    else yield p
  }
}

function main() {
  if (!existsSync(sourceDir)) {
    console.error(`未找到 ${sourceDir}`)
    process.exit(1)
  }
  if (outputDir === sourceDir || sourceDir.startsWith(outputDir + path.sep)) {
    console.error(`输出目录不能是源码目录本身或其父目录：${outputDir}`)
    process.exit(1)
  }

  rmSync(outputDir, { recursive: true, force: true })
  cpSync(sourceDir, outputDir, { recursive: true, filter: (src) => !isExcluded(src) })

  const files = [...walk(outputDir)]
  const leaked = files.filter((f) => isExcluded(f))
  if (leaked.length) {
    console.error('抽离结果中仍残留测试/依赖文件：')
    for (const f of leaked) console.error(`  - ${path.relative(outputDir, f)}`)
    process.exit(1)
  }

  if (npmMode) {
    for (const f of files) {
      if (path.basename(f) !== 'package.json') continue
      const content = readFileSync(f, 'utf8')
      if (content.includes('workspace:*')) {
        writeFileSync(f, content.replaceAll('workspace:*', '*'))
      }
    }
  }

  console.log(
    `已抽离 ${files.length} 个文件到 ${outputDir}${npmMode ? '（workspace:* 已改写为 *）' : ''}`,
  )
}

main()

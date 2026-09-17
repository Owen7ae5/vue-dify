import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { visualizer } from 'rollup-plugin-visualizer'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { defineConfig } from 'vite'
import type { PluginOption } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))
const playground = path.join(root, 'apps/playground')

/** 节点面板一律叫 `Panel.vue`，限定信息只在目录名里，产出文件名时要补回去 */
function panelDirOf(moduleId: string | null | undefined) {
  if (!moduleId) return null
  const [file] = moduleId.split('?')
  if (!file?.endsWith('/Panel.vue')) return null
  return path.basename(path.dirname(file))
}

export default defineConfig(({ mode }) => ({
  root: playground,
  plugins: [
    vue(),
    AutoImport({
      dts: 'src/types/auto-imports.d.ts',
    }),
    Components({
      resolvers: [ElementPlusResolver({ importStyle: false })],
      dts: 'src/types/components.d.ts',
    }),
    ...(mode === 'analyze'
      ? [
          visualizer({
            filename: path.join(root, 'dist/stats.html'),
            gzipSize: true,
            title: 'dify bundle',
          }) as PluginOption,
        ]
      : []),
  ],
  publicDir: path.join(playground, 'public'),
  build: {
    outDir: path.join(root, 'dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 300,
    rolldownOptions: {
      output: {
        /**
         * 节点面板一律叫 `Panel.vue`，默认命名会产出无从区分的 `Panel-<hash>.js`。
         * 限定信息在目录名里，这里补回去，让网络面板和线上堆栈能看出是哪个节点的面板。
         */
        chunkFileNames(chunk) {
          const qualified = panelDirOf(chunk.facadeModuleId)
          if (chunk.name === 'Panel' && qualified) return `assets/${qualified}-panel-[hash].js`
          return 'assets/[name]-[hash].js'
        },
        /** 面板的 CSS 同理，否则 3 个 `Panel-<hash>.css` 也分不出归属 */
        assetFileNames(asset) {
          const qualified = panelDirOf(asset.originalFileNames[0])
          if (qualified) return `assets/${qualified}-panel-[hash][extname]`
          return 'assets/[name]-[hash][extname]'
        },
        /**
         * 把 vue-flow / Lexical / 其余 node_modules 从业务入口拆出，改善缓存命中：
         * 改业务代码时这两个大 chunk 的 hash 不变。总体积不会因此下降。
         */
        codeSplitting: {
          groups: [
            { name: 'vue-flow', test: /node_modules[\\/]@vue-flow/, priority: 20 },
            { name: 'lexical', test: /node_modules[\\/](lexical|@lexical)/, priority: 20 },
            { name: 'element-plus', test: /node_modules[\\/]element-plus/, priority: 15 },
            { name: 'vendor', test: /node_modules/, priority: 10 },
          ],
        },
      },
    },
  },
  /**
   * Lexical 只出现在 `NoteEditorSession` 的动态 import 里，冷启动扫描看不到。
   * 不列入 include 时，第一次进编辑会发现新 dep、重优化，浏览器还拿着旧 `?v=`，
   * 请求 504 Outdated Optimize Dep，async loader 整段挂掉。
   * 只影响 DEV 预构建，不会把 Lexical 打进生产首屏 modulepreload。
   */
  optimizeDeps: {
    include: [
      'lexical',
      '@lexical/extension',
      '@lexical/history',
      '@lexical/html',
      '@lexical/link',
      '@lexical/list',
      '@lexical/rich-text',
      '@lexical/selection',
      '@lexical/utils',
    ],
  },
  server: {
    host: '0.0.0.0',
    warmup: {
      clientFiles: [
        path.join(root, 'packages/worker-flow/nodes/src/ui/shells/NoteEditorSession.vue'),
      ],
    },
  },
}))

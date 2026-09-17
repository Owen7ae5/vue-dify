/// <reference types="vite/client" />

/**
 * `.ts` 文件 import `.vue` 时，tsc / ESLint 的 TypeScript program 不走 Vue 语言服务，
 * 需要这条模块声明。`.vue` 之间的互相引用仍由 vue-tsc 做精确的 SFC 类型检查。
 */
declare module '*.vue' {
  import type { DefineComponent } from 'vue'

  const component: DefineComponent<object, object, unknown>
  export default component
}

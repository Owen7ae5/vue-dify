import { nodeRegistry } from '@mg/worker-flow-nodes'
import { createLazyView } from '../lazy-view'

/**
 * 画布 body 懒加载。
 * 定义没给 `body` 时返回 undefined，由 BaseNode 回落 preview。
 */
export const getNodeBody = createLazyView((type) => nodeRegistry.bodyLoaderOf(type))

export { provideNodeView, useNodeView } from './context'
export type { NodeView } from './context'

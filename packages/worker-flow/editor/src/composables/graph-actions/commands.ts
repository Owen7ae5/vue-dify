import { createChromeCommands } from './chrome-commands'
import { createGraphMutations } from './graph-mutations'
import { createViewCommands } from './view-commands'
import type { GraphSession } from './session'

/**
 * 所有直接操作用户意图的命令：选区、结构、数据、布局、菜单、视图。
 * 生命周期内部函数按职责拆到子模块，`commands.ts` 只负责聚合。
 */
export function createCommandActions(session: GraphSession) {
  return {
    ...createGraphMutations(session),
    ...createChromeCommands(session),
    ...createViewCommands(session),
  }
}

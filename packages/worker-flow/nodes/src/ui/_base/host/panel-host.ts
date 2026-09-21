import { inject, provide, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { NodeRules } from '@mg/worker-flow-core/domain/node-rules'
import type { Issue } from '@mg/worker-flow-core/domain/validation/index'
import type { AppMode, WorkflowGraph } from '@mg/worker-flow-core/types/workflow'

/** 字段/面板只通过此契约读写；宿主负责 provide。 */
export type PanelHost = {
  nodeId: Ref<string | null> | ComputedRef<string | null>
  data: Ref<Record<string, unknown> | null> | ComputedRef<Record<string, unknown> | null>
  graph: ComputedRef<WorkflowGraph>
  commit: (patch: Record<string, unknown>) => void
  issuesOfField: (field: string) => Array<Pick<Issue, 'level' | 'message' | 'code'>>
  /** 宿主是否禁用面板写入；true 时面板应置灰且 commit 不生效 */
  disabled?: Ref<boolean> | ComputedRef<boolean>
  /** 应用模式；Start 面板区分 chat/workflow 的系统变量展示。 */
  appMode?: Ref<AppMode> | ComputedRef<AppMode>
  rules?: NodeRules
}

export const PANEL_HOST_KEY: InjectionKey<PanelHost> = Symbol('mg.wf.PanelHost')

export function providePanelHost(host: PanelHost) {
  provide(PANEL_HOST_KEY, host)
}

export function usePanelHost(): PanelHost {
  const host = inject(PANEL_HOST_KEY, null)
  if (!host) {
    throw new Error('usePanelHost() requires providePanelHost() from the editor (or another host)')
  }
  return host
}

export function tryUsePanelHost(): PanelHost | null {
  return inject(PANEL_HOST_KEY, null)
}

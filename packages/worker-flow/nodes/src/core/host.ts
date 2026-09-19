import type { InjectionKey } from 'vue'
import { inject, provide } from 'vue'
import {
  WORKFLOW_HOST_KEY as HOST_KEY,
  type WorkflowHost,
  type WorkflowHostOption,
} from '@mg/worker-flow-core/domain/ports'

export type { WorkflowHost, WorkflowHostOption }

export const WORKFLOW_HOST_KEY = HOST_KEY as InjectionKey<WorkflowHost>

/** 在当前组件树 provide 一份 host（per-editor，勿挂 App 根给多实例共用）。 */
export function provideWorkflowHost(host: WorkflowHost) {
  provide(WORKFLOW_HOST_KEY, host)
  return host
}

/**
 * 在节点 Panel 内调用，获取宿主注入的接口实现。
 * 未注入即抛；显式 provide `{}` 仍可让面板退化成文本输入。
 */
export function useWorkflowHost(): WorkflowHost {
  const host = inject(WORKFLOW_HOST_KEY, null)
  if (host == null) {
    throw new Error('WorkflowHost 未注入：请在 WorkflowConfigProvider 下提供 host')
  }
  return host
}

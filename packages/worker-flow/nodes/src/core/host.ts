import type { InjectionKey } from 'vue'
import { inject, provide } from 'vue'
import {
  WORKFLOW_OPTION_HOST_KEY as HOST_KEY,
  type WorkflowOptionHost,
  type WorkflowOption,
} from '@mg/worker-flow-core/domain/ports'

export type { WorkflowOptionHost, WorkflowOption }

export const WORKFLOW_OPTION_HOST_KEY = HOST_KEY as InjectionKey<WorkflowOptionHost>

/** 在当前组件树 provide 一份 host（per-editor，勿挂 App 根给多实例共用）。 */
export function provideWorkflowOptionHost(host: WorkflowOptionHost) {
  provide(WORKFLOW_OPTION_HOST_KEY, host)
  return host
}

/**
 * 在节点 Panel 内调用，获取宿主注入的接口实现。
 * 未注入即抛；显式 provide `{}` 仍可让面板退化成文本输入。
 */
export function useWorkflowOptionHost(): WorkflowOptionHost {
  const host = inject(WORKFLOW_OPTION_HOST_KEY, null)
  if (host == null) {
    throw new Error('WorkflowOptionHost 未注入：请在 WorkflowConfigProvider 下提供 host')
  }
  return host
}

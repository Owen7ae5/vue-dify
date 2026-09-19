import { shallowRef } from 'vue'
import type { EditorReport, EditorReportEvent } from '@mg/worker-flow-editor'

/** playground 首批只接 error / timing，其它 kind 丢掉。 */
const HOST_KINDS = new Set(['error', 'timing'])
/** ponytail: 环形上限 100 条，升级成按会话分桶 / 持久化时再换。 */
export const HOST_LOG_CAP = 100

export type HostLogEntry = {
  id: number
  at: number
  name: string
  message: string
}

let nextId = 1
export const hostLogs = shallowRef<HostLogEntry[]>([])

function asText(value: unknown, fallback: string) {
  return typeof value === 'string' && value ? value : fallback
}

function pushError(event: EditorReportEvent) {
  const entry: HostLogEntry = {
    id: nextId++,
    at: Date.now(),
    name: asText(event.name, 'error'),
    message: asText(event.message, '未知错误'),
  }
  const next = hostLogs.value.concat(entry)
  hostLogs.value = next.length > HOST_LOG_CAP ? next.slice(-HOST_LOG_CAP) : next
}

export function clearHostLogs() {
  hostLogs.value = []
}

export function reportEditorEvent(
  event: EditorReportEvent,
  log: Pick<Console, 'error' | 'info'> = console,
) {
  if (!HOST_KINDS.has(event.kind)) return
  if (event.kind === 'error') {
    pushError(event)
    log.error('[wf]', event.name, event.message, event.error)
    return
  }
  log.info('[wf]', event.name, event.ms)
}

export const report: EditorReport = (event) => reportEditorEvent(event)

import { beforeEach, describe, expect, it } from 'vitest'
import { HOST_LOG_CAP, clearHostLogs, hostLogs, reportEditorEvent } from '../report'

function silentLog() {
  return {
    error: () => undefined,
    info: () => undefined,
  }
}

describe('playground report', () => {
  beforeEach(() => {
    clearHostLogs()
  })

  it('只转发 error / timing', () => {
    const calls: unknown[][] = []
    const log = {
      error: (...args: unknown[]) => {
        calls.push(['error', ...args])
      },
      info: (...args: unknown[]) => {
        calls.push(['info', ...args])
      },
    }
    reportEditorEvent({ kind: 'error', name: 'importYaml', message: 'bad' }, log)
    reportEditorEvent({ kind: 'timing', name: 'apply', ms: 1.2 }, log)
    reportEditorEvent({ kind: 'other', name: 'skip' }, log)
    expect(calls).toEqual([
      ['error', '[wf]', 'importYaml', 'bad', undefined],
      ['info', '[wf]', 'apply', 1.2],
    ])
  })

  it('只把 error 收进面板，并截到上限', () => {
    reportEditorEvent({ kind: 'error', name: 'importYaml', message: 'bad' }, silentLog())
    reportEditorEvent({ kind: 'timing', name: 'apply', ms: 1 }, silentLog())
    reportEditorEvent({ kind: 'other', name: 'skip' }, silentLog())
    expect(hostLogs.value).toMatchObject([{ name: 'importYaml', message: 'bad' }])

    for (let index = 0; index < HOST_LOG_CAP; index++) {
      reportEditorEvent({ kind: 'error', name: 'flood', message: String(index) }, silentLog())
    }
    expect(hostLogs.value).toHaveLength(HOST_LOG_CAP)
    expect(hostLogs.value[0]?.message).toBe('0')
    expect(hostLogs.value.at(-1)?.message).toBe(String(HOST_LOG_CAP - 1))
  })
})

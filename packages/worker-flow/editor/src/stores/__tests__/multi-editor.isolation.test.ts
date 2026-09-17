import { describe, expect, it } from 'vitest'
import { createCanvasStore } from '@mg/worker-flow-editor/stores/canvas/index'
import { createHistoryStore } from '@mg/worker-flow-editor/stores/history/index'
import { createThemeStore } from '@mg/worker-flow-editor/stores/theme/index'
import { createUiStore } from '@mg/worker-flow-editor/stores/ui/index'
import { createWorkflowMetaStore } from '@mg/worker-flow-editor/stores/workflow-meta/index'
import { createWorkflowStore } from '@mg/worker-flow-editor/stores/workflow/index'

describe('multi editor store isolation', () => {
  it('两套 create* 实例互不影响', () => {
    const aWorkflow = createWorkflowStore()
    const aMeta = createWorkflowMetaStore()
    const aCanvas = createCanvasStore()
    const aUi = createUiStore(aWorkflow)
    createHistoryStore({ workflow: aWorkflow, canvas: aCanvas, ui: aUi })
    aMeta.setAppName('Editor A')
    aUi.selectNode('node-a')

    const bWorkflow = createWorkflowStore()
    const bMeta = createWorkflowMetaStore()
    const bCanvas = createCanvasStore()
    const bUi = createUiStore(bWorkflow)
    createHistoryStore({ workflow: bWorkflow, canvas: bCanvas, ui: bUi })
    bMeta.setAppName('Editor B')
    bUi.selectNode('node-b')

    expect(aWorkflow).not.toBe(bWorkflow)
    expect(aMeta).not.toBe(bMeta)
    expect(aUi).not.toBe(bUi)
    expect(aMeta.appName).toBe('Editor A')
    expect(bMeta.appName).toBe('Editor B')
    expect(aUi.selectedNodeId).toBe('node-a')
    expect(bUi.selectedNodeId).toBe('node-b')
  })

  it('theme 多次 create 是独立实例', () => {
    const t1 = createThemeStore()
    const t2 = createThemeStore()
    expect(t1).not.toBe(t2)
    t1.setTheme('dark')
    t2.setTheme('light')
    expect(t1.theme).toBe('dark')
    expect(t2.theme).toBe('light')
  })
})

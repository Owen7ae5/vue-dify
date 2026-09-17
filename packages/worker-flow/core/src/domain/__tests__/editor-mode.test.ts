import { describe, expect, it } from 'vitest'
import {
  EDITOR_CAPABILITY_PRESETS,
  allowsGraphEdit,
  editorCapabilities,
} from '@mg/worker-flow-core/domain/chrome/editor-mode'
import { EditorMode } from '@mg/worker-flow-core/types/workflow'

describe('editorCapabilities', () => {
  it('edit 预设放开改图面，preview 只留导航与单选', () => {
    const edit = editorCapabilities(EditorMode.Edit)
    const preview = editorCapabilities(EditorMode.Preview)

    expect(edit).toEqual(EDITOR_CAPABILITY_PRESETS[EditorMode.Edit])
    expect(allowsGraphEdit(edit)).toBe(true)

    expect(preview.panZoom).toBe(true)
    expect(preview.singleSelect).toBe(true)
    expect(preview.multiSelect).toBe(false)
    expect(preview.nodesDraggable).toBe(false)
    expect(preview.nodesConnectable).toBe(false)
    expect(preview.contextMenus).toBe(false)
    expect(preview.createNodes).toBe(false)
    expect(preview.historyToolbar).toBe(false)
    expect(preview.historyRecord).toBe(false)
    expect(preview.operatorAddNode).toBe(false)
    expect(preview.operatorAddNote).toBe(false)
    expect(preview.organizeLayout).toBe(true)
    expect(preview.operatorMore).toBe(false)
    expect(preview.noteInteract).toBe(false)
    expect(preview.containerResize).toBe(false)
    expect(preview.pointerMode).toBe(false)
    expect(allowsGraphEdit(preview)).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import {
  EXPORT_EXCLUDE,
  IMAGE_EXPORT_SECTIONS,
  IMAGE_FORMAT_LABEL,
  IMAGE_FORMATS,
  exportExcludeSelectors,
  exportImageFilename,
  isExportExcluded,
} from '@mg/worker-flow-core/domain/canvas/export-image'

describe('domain/export-image', () => {
  it('names current-view and whole-workflow files from the app name', () => {
    expect(exportImageFilename('示例工作流', 'png', 'view')).toBe('示例工作流.png')
    expect(exportImageFilename('示例工作流', 'jpeg', 'workflow')).toBe(
      '示例工作流-whole-workflow.jpeg',
    )
    expect(exportImageFilename('  ', 'svg', 'view')).toBe('workflow.svg')
  })

  it('lists both capture scopes and the three formats', () => {
    expect(IMAGE_EXPORT_SECTIONS.map((section) => section.scope)).toEqual(['view', 'workflow'])
    expect([...IMAGE_FORMATS]).toEqual(['png', 'jpeg', 'svg'])
    expect(IMAGE_FORMAT_LABEL.png).toBe('导出为 PNG')
  })

  it('excludes node chrome and selection overlays from the capture', () => {
    expect(exportExcludeSelectors()).toEqual([...EXPORT_EXCLUDE])
    expect(
      isExportExcluded({
        matches: (selector) => selector.includes('[data-node-more]'),
      }),
    ).toBe(true)
    expect(isExportExcluded({ matches: () => false })).toBe(false)
  })
})

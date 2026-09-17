/**
 * 导出截图时要藏掉的 chrome。+ / More / 辅助线 / 框选框进图就是脏的。
 * `workflow` 范围会先 fit 整图，必须关视口裁剪，否则边残影。
 */
export const IMAGE_FORMATS = ['png', 'jpeg', 'svg'] as const

export type ImageFormat = (typeof IMAGE_FORMATS)[number]

export const EXPORT_SCOPES = ['view', 'workflow'] as const

export type ExportScope = (typeof EXPORT_SCOPES)[number]

export const IMAGE_FORMAT_LABEL: Record<ImageFormat, string> = {
  png: '导出为 PNG',
  jpeg: '导出为 JPEG',
  svg: '导出为 SVG',
}

export const IMAGE_EXPORT_SECTIONS = [
  { scope: 'view', label: '当前视图' },
  { scope: 'workflow', label: '整个工作流' },
] as const

export const EXPORT_FIT_MIN_ZOOM = 0.01

export const EXPORT_EXCLUDE = [
  '[data-export-ignore]',
  '[data-node-more]',
  '[data-edge-add]',
  '.add-node-btn',
  '.align-guides',
  '.vue-flow__selection',
  '.vue-flow__nodesselection',
  '.vue-flow__edgeupdater',
] as const

export function exportImageFilename(appName: string, format: ImageFormat, scope: ExportScope) {
  const base = appName.trim() || 'workflow'
  const suffix = scope === 'workflow' ? '-whole-workflow' : ''
  return `${base}${suffix}.${format}`
}

export function exportExcludeSelectors(): string[] {
  return [...EXPORT_EXCLUDE]
}

export function isExportExcluded(el: { matches?: (selector: string) => boolean }) {
  return Boolean(el.matches?.(EXPORT_EXCLUDE.join(', ')))
}

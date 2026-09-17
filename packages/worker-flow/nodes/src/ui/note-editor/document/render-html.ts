import {
  extractPlainText,
  isEmptyNoteValue,
  normalizeEditorState,
  type SerializedLike,
} from './serialize'

const P = 'note-editor-theme_paragraph'
const UL = 'note-editor-theme_list-ul'
const LI = 'note-editor-theme_list-li'
const LINK = 'note-editor-theme_link'
const BOLD = 1
const ITALIC = 2
const STRIKE = 4
const FONT_SIZE = /(?:^|;)\s*font-size:\s*(\d+(?:\.\d+)?(?:px|rem|em))\s*(?:;|$)/i

/**
 * 编辑态校验和只读渲染共用：只允许 http(s)。
 * 空串表示清除链接，由调用方单独放行。
 */
export function isNoteHref(url: string) {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function escapeHref(url: string) {
  return url
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * 只读态给 `v-html` 用的安全 HTML。文本全转义，标签白名单，href 只放 http(s)。
 */
export function renderNoteHtml(value?: string | null): string {
  if (isEmptyNoteValue(value)) return ''
  const normalized = normalizeEditorState(value)
  if (normalized) {
    try {
      const parsed = JSON.parse(normalized) as SerializedLike
      return renderNode(parsed.root ?? parsed)
    } catch {
      return ''
    }
  }
  if (!value) return ''
  return renderPlain(extractPlainText(value))
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function renderPlain(text: string) {
  if (!text) return ''
  return text
    .split('\n')
    .map((line) => `<p class="${P}">${escapeHtml(line) || '<br>'}</p>`)
    .join('')
}

function sanitizeStyle(style?: string) {
  if (!style) return ''
  const match = FONT_SIZE.exec(style)
  const size = match?.[1]
  return size ? `font-size: ${size}` : ''
}

function renderText(node: SerializedLike): string {
  let html = escapeHtml(node.text ?? '')
  const format = typeof node.format === 'number' ? node.format : 0
  if (format & BOLD) html = `<strong class="note-editor-theme_text-bold">${html}</strong>`
  if (format & ITALIC) html = `<em class="note-editor-theme_text-italic">${html}</em>`
  if (format & STRIKE) html = `<s class="note-editor-theme_text-strikethrough">${html}</s>`
  const style = sanitizeStyle(node.style)
  if (style) html = `<span style="${style}">${html}</span>`
  return html
}

function renderChildren(node: SerializedLike) {
  return (node.children ?? []).map(renderNode).join('')
}

function renderNode(node?: SerializedLike): string {
  if (!node) return ''
  const inner = renderChildren(node)
  switch (node.type) {
    case 'root':
      return inner
    case 'paragraph':
    case 'quote':
    case 'heading':
      return `<p class="${P}">${inner || '<br>'}</p>`
    case 'list':
      return node.listType === 'number' ? `<ol>${inner}</ol>` : `<ul class="${UL}">${inner}</ul>`
    case 'listitem':
      return `<li class="${LI}">${inner}</li>`
    case 'link': {
      const url = typeof node.url === 'string' ? node.url : ''
      if (!isNoteHref(url)) return inner
      return `<a class="${LINK}" href="${escapeHref(url)}" target="_blank" rel="noreferrer">${inner}</a>`
    }
    case 'text':
      return renderText(node)
    case 'linebreak':
      return '<br>'
    default:
      return inner
  }
}

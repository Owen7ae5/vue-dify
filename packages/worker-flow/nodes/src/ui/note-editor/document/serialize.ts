import { isRecord } from '@mg/worker-flow-core/utils/guards'

const BLOCK_TYPES = new Set(['paragraph', 'heading', 'listitem', 'quote'])

export type SerializedLike = {
  type?: string
  text?: string
  format?: number
  style?: string
  url?: string
  listType?: string
  root?: SerializedLike
  children?: SerializedLike[]
}

/**
 * JSON.parse 返回 any，断言成 SerializedLike 会让类型系统以为结构必然完整——
 * 而 `JSON.parse('null')`、`JSON.parse('5')` 都能过 try 块。这里保持 unknown 并显式收窄。
 */
export function isLexicalEditorState(value?: string | null): boolean {
  if (!value) return false
  try {
    const parsed: unknown = JSON.parse(value)
    return isRecord(parsed) && Boolean(parsed.root)
  } catch {
    return false
  }
}

export function looksLikeHtml(value?: string | null): boolean {
  return Boolean(value && /<\/?[a-z][\s\S]*>/i.test(value))
}

export function normalizeEditorState(value?: string | null): string {
  if (!value) return ''
  try {
    const parsed: unknown = JSON.parse(value)
    if (!isRecord(parsed) || !parsed.root) return ''
    return JSON.stringify(parsed)
  } catch {
    return ''
  }
}

export function sameEditorState(left?: string | null, right?: string | null): boolean {
  return normalizeEditorState(left) === normalizeEditorState(right)
}

export function noteEditorSource(data: { text?: string; desc?: string }) {
  if (isLexicalEditorState(data.text)) return data.text ?? ''
  if (isLexicalEditorState(data.desc)) return data.desc ?? ''
  return data.text || data.desc || ''
}

/**
 * 单一空段落（可带空文本 / 软换行）视为没有内容。空列表不算，因为项目符号已经占位。
 */
export function isEmptyNoteValue(value?: string | null): boolean {
  if (!value) return true
  const normalized = normalizeEditorState(value)
  if (normalized) {
    try {
      return isEmptySerializedRoot(JSON.parse(normalized) as SerializedLike)
    } catch {
      return true
    }
  }
  return !extractPlainText(value)
}

function isEmptySerializedRoot(node: SerializedLike): boolean {
  const root = node.root ?? node
  const children = root.children ?? []
  if (children.length === 0) return true
  if (children.length > 1) return false
  const child = children[0]
  if (child?.type !== 'paragraph') return false
  return (child.children ?? []).every(isEmptyInline)
}

function isEmptyInline(node: SerializedLike): boolean {
  if (node.type === 'linebreak') return true
  if (node.type === 'text') return !(node.text ?? '')
  if (node.type === 'link') return (node.children ?? []).every(isEmptyInline)
  return false
}

export function extractPlainText(value?: string | null): string {
  const normalized = normalizeEditorState(value)
  if (normalized) {
    try {
      const parsed = JSON.parse(normalized) as SerializedLike
      return collectText(parsed.root ?? parsed).replace(/\n+$/, '')
    } catch {
      return ''
    }
  }
  if (!value) return ''
  return stripHtml(value)
}

function collectText(node?: SerializedLike): string {
  if (!node) return ''
  if (typeof node.text === 'string') return node.text
  const inner = (node.children ?? []).map(collectText).join('')
  if (node.type && BLOCK_TYPES.has(node.type)) return `${inner}\n`
  return inner
}

function stripHtml(value: string) {
  return value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

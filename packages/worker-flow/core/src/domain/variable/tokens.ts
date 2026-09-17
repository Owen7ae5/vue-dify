import { assertPresent } from '@mg/worker-flow-core/domain/invariant'

export type PromptToken =
  { kind: 'text'; text: string } | { kind: 'variable'; nodeId: string; variable: string }

const TEMPLATE_REF = /\{\{#([^.{}#]+)\.([^#]+)#\}\}/g

export function parsePromptTokens(text: string): PromptToken[] {
  const tokens: PromptToken[] = []
  let cursor = 0
  TEMPLATE_REF.lastIndex = 0
  for (const match of text.matchAll(TEMPLATE_REF)) {
    const index = assertPresent(match.index, 'match.index')
    if (index > cursor) tokens.push({ kind: 'text', text: text.slice(cursor, index) })
    const nodeId = match[1]
    const variable = match[2]
    if (nodeId && variable) tokens.push({ kind: 'variable', nodeId, variable })
    cursor = index + match[0].length
  }
  if (cursor < text.length) tokens.push({ kind: 'text', text: text.slice(cursor) })
  return tokens
}

export function serializePromptTokens(tokens: PromptToken[]): string {
  return tokens
    .map((token) =>
      token.kind === 'text' ? token.text : `{{#${token.nodeId}.${token.variable}#}}`,
    )
    .join('')
}

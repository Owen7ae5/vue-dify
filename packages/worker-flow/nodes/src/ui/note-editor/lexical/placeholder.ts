import { $getRoot, $isParagraphNode, type EditorState, type LexicalEditor } from 'lexical'

function isPlaceholderRoot() {
  const root = $getRoot()
  if (root.getTextContent() !== '') return false
  const children = root.getChildren()
  if (children.length === 0) return true
  if (children.length > 1) return false
  const child = children[0]
  return child !== undefined && $isParagraphNode(child)
}

export function isPlaceholderEditorState(state: EditorState) {
  return state.read(() => isPlaceholderRoot())
}

/**
 * 空列表的文本仍是空串，但项目符号已经占位。只在根下单一空段落时显示占位。
 */
export function canShowPlaceholder(editor: LexicalEditor) {
  if (editor.isComposing()) return false
  return isPlaceholderEditorState(editor.getEditorState())
}

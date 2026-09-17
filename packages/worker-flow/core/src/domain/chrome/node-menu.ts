export type NodeMenuKind = 'node' | 'note'

export type NodeMenuAction = 'change' | 'copy' | 'duplicate' | 'author' | 'remove'

export type NodeMenuEntry =
  | { type: 'sep'; id: string }
  | {
      type: 'item'
      id: NodeMenuAction
      label: string
      danger?: boolean
      switch?: boolean
    }

const NODE_MENU: Record<NodeMenuKind, NodeMenuEntry[]> = {
  node: [
    { type: 'item', id: 'change', label: '更改节点' },
    { type: 'sep', id: 'sep-edit' },
    { type: 'item', id: 'copy', label: '拷贝' },
    { type: 'item', id: 'duplicate', label: '复制' },
    { type: 'sep', id: 'sep-remove' },
    { type: 'item', id: 'remove', label: '删除', danger: true },
  ],
  note: [
    { type: 'item', id: 'copy', label: '拷贝' },
    { type: 'item', id: 'duplicate', label: '复制' },
    { type: 'sep', id: 'sep-author' },
    { type: 'item', id: 'author', label: '显示作者', switch: true },
    { type: 'sep', id: 'sep-remove' },
    { type: 'item', id: 'remove', label: '删除', danger: true },
  ],
}

export function nodeMenuEntries(kind: NodeMenuKind) {
  return NODE_MENU[kind]
}

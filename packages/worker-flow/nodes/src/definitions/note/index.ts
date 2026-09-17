import { NOTE_AUTHOR } from '@mg/worker-flow-core/constants/workflow'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

/**
 * 注释没有侧栏面板，与容器锚点同一形态：就地编辑走 `NoteNode.vue`，
 * Click 不开配置面板。见 ADR-0026。
 */
export default defineNode({
  type: BlockEnum.Note,
  order: 230,
  kind: 'note',
  meta: { title: '便签', description: '', color: '#f79009', group: 'output' },
  rules: { noOutgoing: true, noIncoming: true },
  defaults: () => ({
    title: '便签',
    desc: '',
    text: '',
    theme: 'blue' as const,
    note_font_size: 'md' as const,
    author: NOTE_AUTHOR,
    showAuthor: true,
  }),
})

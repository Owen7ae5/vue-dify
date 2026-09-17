/** Vue 壳：可编辑区、Provider。 */
export { default as NoteEditor } from './ui/NoteEditor.vue'
export { default as NoteEditorProvider } from './ui/NoteEditorProvider.vue'
/** Lexical 宿主：工具栏命令、格式状态。 */
export { useNoteCommands, type NoteCommand } from './lexical/commands'
export { DEFAULT_NOTE_FONT_SIZE, useNoteEditorContext } from './lexical/context'
/** 文档 I/O：落盘规范化、只读 HTML。 */
export { noteEditorSource } from './document/serialize'
export { renderNoteHtml } from './document/render-html'

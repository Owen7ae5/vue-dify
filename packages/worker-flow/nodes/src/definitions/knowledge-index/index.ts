import { requireSelector } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.KnowledgeBase,
  order: 22,
  kind: 'base',
  meta: {
    title: '知识入库',
    description: '将上游文本动态写入知识库',
    color: '#17b26a',
    group: 'knowledge',
    icon: 'Library',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    index_chunk_variable_selector: [],
    chunk_structure: 'text_model' as const,
    indexing_technique: 'high_quality' as const,
    embedding_model: '',
    embedding_model_provider: '',
    keyword_number: 8,
    retrieval_model: { search_method: 'semantic_search', top_k: 3 },
  }),
  outputVars: () => [
    { variable: 'document_id', type: VarType.string },
    { variable: 'status', type: VarType.string },
  ],
  preview: (data) => ({
    kind: 'text',
    text: data.embedding_model || '设置入库',
  }),
  validate: (data) =>
    requireSelector(
      data.index_chunk_variable_selector,
      'index_chunk_variable_selector',
      '请选择待索引变量',
    ),
  panel: () => import('./Panel.vue'),
})

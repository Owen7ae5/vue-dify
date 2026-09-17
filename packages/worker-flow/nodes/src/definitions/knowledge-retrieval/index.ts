import { requireNonEmpty, requireSelector } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.KnowledgeRetrieval,
  order: 20,
  kind: 'base',
  meta: {
    title: '知识检索',
    description: '从知识库检索相关内容',
    color: '#17b26a',
    group: 'knowledge',
    icon: 'BookOpen',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({
    query_variable_selector: [],
    dataset_ids: [],
    retrieval_mode: 'multiple' as const,
    multiple_retrieval_config: { top_k: 4, score_threshold: 0.5, reranking_enable: false },
    metadata_filtering_mode: 'disabled' as const,
  }),
  outputVars: () => [{ variable: 'result', type: VarType.arrayObject }],
  preview: (data) => ({
    kind: 'text',
    text: data.dataset_ids?.length ? `${data.dataset_ids.length} 个知识库` : '选择知识库',
  }),
  validate: (data) => [
    ...requireSelector(data.query_variable_selector, 'query_variable_selector', '请选择查询变量'),
    ...requireNonEmpty(data.dataset_ids, 'dataset_ids', '知识库 不能为空'),
  ],
  panel: () => import('./Panel.vue'),
})

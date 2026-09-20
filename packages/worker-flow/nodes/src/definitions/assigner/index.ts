import { requireNonEmpty } from '@mg/worker-flow-nodes/core/shared'
import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

export default defineNode({
  type: BlockEnum.Assigner,
  order: 130,
  kind: 'base',
  meta: {
    title: '变量赋值',
    description: '给变量赋值',
    color: '#2e90fa',
    group: 'transform',
    icon: 'ArrowRightLeft',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({ version: '2' as const, items: [] }),
  preview: (data) => ({
    kind: 'text',
    text: data.items?.length ? `${data.items.length} 项赋值` : '设置赋值',
  }),
  validate: (data) => requireNonEmpty(data.items, 'items', '请设置赋值'),
  panel: () => import('./Panel.vue'),
})

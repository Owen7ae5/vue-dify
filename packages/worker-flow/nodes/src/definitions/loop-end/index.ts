import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

/** `prevAs` 让它的前驱池借用 LoopStart 的，从而只接受容器内部的节点 */
export default defineNode({
  type: BlockEnum.LoopEnd,
  order: 220,
  kind: 'anchor',
  meta: { title: '循环终点', description: '', color: '#6172f3', group: 'container' },
  rules: { protected: true, noOutgoing: true, prevAs: BlockEnum.LoopStart },
  defaults: () => ({ title: '' }),
})

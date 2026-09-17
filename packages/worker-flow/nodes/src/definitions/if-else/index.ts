import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum } from '@mg/worker-flow-core/types/workflow'

/** `cases` 为空时也要给出 IF 分支，否则节点会退化成只有 ELSE 的死分支 */
const FALLBACK_CASE = { case_id: 'true', logical_operator: 'and', conditions: [] } as const

export default defineNode({
  type: BlockEnum.IfElse,
  order: 50,
  kind: 'base',
  meta: {
    title: '条件分支',
    description: '按条件走不同分支',
    color: '#06aed4',
    group: 'logic',
    icon: 'Diamond',
  },
  rules: { inPalette: true, nextable: true, inner: true },
  defaults: () => ({ cases: [{ ...FALLBACK_CASE, conditions: [] }] }),
  sourceHandles: (data) => {
    const cases = data.cases ?? [{ ...FALLBACK_CASE, conditions: [] }]
    return [
      ...cases.map((item, index) => ({
        id: item.case_id,
        label: index === 0 ? 'IF' : `ELIF ${index}`,
      })),
      { id: 'false', label: 'ELSE' },
    ]
  },
  validate: (data) => {
    const cases = data.cases ?? []
    if (!cases.length) return [{ level: 'error', field: 'cases', message: 'IF 不能为空' }]
    for (const [index, item] of cases.entries()) {
      const label = index === 0 ? 'IF' : `ELIF ${index}`
      const empty = !item.conditions.length
      const incomplete = item.conditions.some(
        (cond) =>
          !(cond.variable_selector[0] && cond.variable_selector[1] && cond.comparison_operator),
      )
      if (empty || incomplete) {
        return [{ level: 'error', field: 'cases', message: `${label} 不能为空` }]
      }
    }
    return []
  },
  panel: () => import('./Panel.vue'),
})

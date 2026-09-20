import { defineNode } from '@mg/worker-flow-nodes/core/registry/define'
import { BlockEnum, InputVarType, VarType } from '@mg/worker-flow-core/types/workflow'
import type { InputVar } from '@mg/worker-flow-core/types/workflow'

function startVariables(): InputVar[] {
  return [
    {
      variable: 'query',
      label: 'Query',
      type: InputVarType.paragraph,
      required: true,
      max_length: 1000,
    },
  ]
}

export default defineNode({
  type: BlockEnum.Start,
  order: 0,
  kind: 'base',
  meta: {
    title: '开始',
    description: '定义工作流输入变量',
    color: '#296dff',
    group: 'start',
    icon: 'House',
  },
  rules: {
    inPalette: true,
    isStart: true,
    isSingleton: true,
    protected: true,
    noIncoming: true,
  },
  defaults: () => ({ variables: startVariables() }),
  outputVars: (data) =>
    (data.variables ?? []).map((item) => ({ variable: item.variable, type: VarType.string })),
  preview: (data) => ({
    kind: 'chips',
    items: (data.variables ?? []).map(
      (item) => `${item.variable} · ${item.label || item.variable}`,
    ),
    empty: '设置输入变量',
  }),
  migrate: (data) => {
    const variables = data.variables?.map((item) => ({
      ...item,
      label: item.label || item.variable,
    }))
    return { ...data, variables }
  },
  panel: () => import('./Panel.vue'),
})

import { computed, defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import VarPicker from '../fields/components/VarPicker.vue'
import { providePanelHost, type PanelHost } from '../host'
import { createStubNodeRules, stubNode } from '@mg/worker-flow-core/test/fixtures/node-rules.stub'
import { BlockEnum, VarType } from '@mg/worker-flow-core/types/workflow'
import type { WorkflowGraph } from '@mg/worker-flow-core/types/workflow'

function makeGraph(): WorkflowGraph {
  return {
    nodes: [
      {
        id: 'start-1',
        type: 'custom',
        position: { x: 0, y: 0 },
        width: 100,
        height: 40,
        data: {
          type: BlockEnum.Start,
          title: 'Start',
          desc: '',
          selected: false,
        },
      },
      {
        id: 'llm-1',
        type: 'custom',
        position: { x: 200, y: 0 },
        width: 100,
        height: 40,
        data: {
          type: BlockEnum.LLM,
          title: 'LLM',
          desc: '',
          selected: false,
        },
      },
      {
        id: 'answer-1',
        type: 'custom',
        position: { x: 400, y: 0 },
        width: 100,
        height: 40,
        data: {
          type: BlockEnum.Answer,
          title: 'Answer',
          desc: '',
          selected: false,
        },
      },
    ],
    edges: [
      {
        id: 'e1',
        type: 'custom',
        source: 'start-1',
        target: 'llm-1',
        sourceHandle: 'source',
        targetHandle: 'target',
        data: {
          sourceType: BlockEnum.Start,
          targetType: BlockEnum.LLM,
          isInIteration: false,
          isInLoop: false,
        },
      },
      {
        id: 'e2',
        type: 'custom',
        source: 'llm-1',
        target: 'answer-1',
        sourceHandle: 'source',
        targetHandle: 'target',
        data: {
          sourceType: BlockEnum.LLM,
          targetType: BlockEnum.Answer,
          isInIteration: false,
          isInLoop: false,
        },
      },
    ],
    viewport: { x: 0, y: 0, zoom: 1 },
  }
}

describe('PanelHost rules 注入', () => {
  it('VarPicker 通过 PanelHost.rules 解析上游变量', () => {
    const rules = createStubNodeRules([
      stubNode({
        type: BlockEnum.LLM,
        order: 1,
        kind: 'base',
        meta: { title: 'LLM', description: '', color: '#444', group: 'logic' },
        rules: { inPalette: true, nextable: true },
        outputVars: () => [{ variable: 'from_host', type: VarType.string }],
      }),
    ])

    const nodeId = ref('answer-1')
    const host: PanelHost = {
      nodeId,
      data: ref({}),
      graph: computed(() => makeGraph()),
      commit: () => undefined,
      issuesOfField: () => [],
      rules,
    }

    const Root = defineComponent({
      setup() {
        providePanelHost(host)
        return () => h(VarPicker)
      },
    })

    const wrapper = mount(Root)
    expect(wrapper.text()).toContain('from_host')
    wrapper.unmount()
  })
})

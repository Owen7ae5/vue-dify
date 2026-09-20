import { describe, expect, it, vi } from 'vitest'
import {
  commitSelector,
  filterPaletteMetas,
  groupPaletteMetas,
  selectorAllowed,
  selectorPinnedId,
  selectorTitle,
} from '@mg/worker-flow-core/domain/chrome/selector'
import { AppMode, BlockEnum } from '@mg/worker-flow-core/types/workflow'

const workflow = { appMode: AppMode.Workflow }

describe('domain/selector', () => {
  it('maps each mode to a title and pin', () => {
    expect(selectorTitle('after')).toBe('添加节点')
    expect(selectorTitle('on-edge')).toBe('插入节点')
    expect(selectorTitle('replace')).toBe('更改节点')
    expect(selectorPinnedId('after', 'a', 'b')).toBe('a')
    expect(selectorPinnedId('before', 'a', 'b')).toBe('b')
    expect(selectorPinnedId('on-edge', 'a', 'b')).toBe(null)
  })

  it('resolves allowed blocks from the mode table', () => {
    expect(selectorAllowed('after', { ...workflow, sourceType: BlockEnum.Start })).toContain(
      BlockEnum.LLM,
    )
    expect(selectorAllowed('after', workflow)).toEqual([])
    expect(selectorAllowed('on-pane', workflow)).toContain(BlockEnum.LLM)
    expect(selectorAllowed('on-pane', workflow)).toContain(BlockEnum.TriggerWebhook)
    expect(selectorAllowed('replace', workflow)).not.toContain(BlockEnum.Iteration)
    expect(selectorAllowed('replace', workflow)).not.toContain(BlockEnum.TriggerWebhook)
    expect(
      selectorAllowed('on-edge', {
        ...workflow,
        sourceType: BlockEnum.Start,
        targetType: BlockEnum.End,
      }),
    ).toContain(BlockEnum.LLM)
    expect(selectorAllowed('before', { ...workflow, targetType: BlockEnum.End })).toContain(
      BlockEnum.LLM,
    )
  })

  it('commits through the mapped action', () => {
    const commit = {
      place: vi.fn(),
      startCandidate: vi.fn(),
    }
    commitSelector('on-edge', BlockEnum.Code, commit)
    expect(commit.place).toHaveBeenCalledWith('on-edge', BlockEnum.Code)
    commitSelector('on-pane', BlockEnum.LLM, commit)
    expect(commit.startCandidate).toHaveBeenCalledWith(BlockEnum.LLM)
    commitSelector('replace', BlockEnum.LLM, commit)
    expect(commit.place).toHaveBeenCalledWith('replace', BlockEnum.LLM)
  })

  it('filters palette metas by allow-list and keyword', () => {
    const metas = [
      {
        type: BlockEnum.LLM,
        title: 'LLM',
        description: '调用大语言模型',
        group: 'default' as const,
      },
      { type: BlockEnum.Code, title: '代码', description: '运行代码', group: 'transform' as const },
    ]
    expect(filterPaletteMetas(metas, [BlockEnum.LLM, BlockEnum.Code], '')).toHaveLength(2)
    expect(filterPaletteMetas(metas, [BlockEnum.LLM], '').map((item) => item.type)).toEqual([
      BlockEnum.LLM,
    ])
    expect(filterPaletteMetas(metas, [BlockEnum.LLM, BlockEnum.Code], 'llm')).toEqual([metas[0]])
    expect(filterPaletteMetas(metas, [BlockEnum.LLM, BlockEnum.Code], '没有这个')).toEqual([])
  })

  it('groups filtered metas in BLOCK_GROUP_ORDER', () => {
    const grouped = groupPaletteMetas([
      { type: BlockEnum.Code, title: '代码', description: '', group: 'transform' },
      { type: BlockEnum.LLM, title: 'LLM', description: '', group: 'default' },
    ])
    expect(grouped.map((item) => item.group)).toEqual(['default', 'transform'])
    expect(grouped[0]?.title).toBe('')
    expect(grouped[1]?.title).toBe('转换')
  })
})

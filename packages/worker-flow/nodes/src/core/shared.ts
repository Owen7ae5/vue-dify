import type { NodeIssue } from '@mg/worker-flow-core/domain/validation/types'
import { VarType } from '@mg/worker-flow-core/types/workflow'
import type { ValueSelector, Var } from '@mg/worker-flow-core/types/workflow'

/**
 * 多个节点定义共用的默认值与输出形状。
 *
 * 只放**真正跨节点复用**的东西。单个节点独有的默认值属于它自己的 `index.ts`——放到这里
 * 会重新长出一个中心文件，正是 `catalog.ts` 当初的样子。
 */

/** LLM / Agent / 问题分类 / 参数提取共用的默认模型配置 */
export function chatModel() {
  return {
    provider: '',
    name: '',
    mode: 'chat',
    completion_params: { temperature: 0.7 },
  }
}

/** 工具与 Agent 的输出形状一致：都是工具调用的返回 */
export const TOOL_OUTPUT: Var[] = [
  { variable: 'text', type: VarType.string },
  { variable: 'files', type: VarType.arrayFile },
  { variable: 'json', type: VarType.any },
]

/** 把 DSL schema 的字符串类型名收成 `VarType`。Code / 参数提取的输出声明共用。 */
export function mapSchemaType(type: string): VarType {
  const match = (Object.values(VarType) as string[]).find((item) => item === type)
  return (match as VarType | undefined) ?? VarType.string
}

export function requireText(
  value: string | undefined,
  field: string,
  message: string,
): NodeIssue[] {
  return value?.trim() ? [] : [{ level: 'error', field, message }]
}

export function requireSelector(
  value: ValueSelector | undefined,
  field: string,
  message: string,
): NodeIssue[] {
  const nodeId = value?.[0]
  const variable = value?.[1]
  if (typeof nodeId === 'string' && typeof variable === 'string' && nodeId && variable) return []
  return [{ level: 'error', field, message }]
}

export function requireNonEmpty(
  value: readonly unknown[] | undefined,
  field: string,
  message: string,
): NodeIssue[] {
  return value?.length ? [] : [{ level: 'error', field, message }]
}

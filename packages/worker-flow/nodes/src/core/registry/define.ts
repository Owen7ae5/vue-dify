import { identityMigrate } from '@mg/worker-flow-core/domain/registry/index'
import type { BlockEnum } from '@mg/worker-flow-core/types/workflow'
import { NODE_FORM_SCHEMAS } from '@mg/worker-flow-nodes/core/form-schema-map'
import type { AnyNodeDefinition, NodeDefinition } from './types'

/**
 * 声明一个节点定义。
 *
 * 入参是 `NodeDefinition<K>`，K 由 `type` 字段推导，于是同一个对象字面量里各回调的
 * 入参被收窄到该节点类型：LLM 定义的 `preview` 里读 IfElse 的 `cases` 会编译失败。
 * 直接写 `const def: AnyNodeDefinition = {...}` 得不到这个效果——K 被固定成
 * `BlockEnum`，回调入参退化成全节点联合。
 *
 * 返回值擦除到 `AnyNodeDefinition`。这不是偷懒：在 `strictFunctionTypes` 下
 * `NodeDefinition<'code'>` **不**可赋给 `NodeDefinition<BlockEnum>`，因为回调入参
 * 处于逆变位置（需要「全节点联合」可赋给「code 节点」，显然不成立）。注册表要把各
 * 类型的定义装进同一个 Map，就必须在某处擦除；收在这一行里，是唯一一处，且换来的是
 * 定义体内部的完整收窄。注册表按 `data.type` 索引后再调用回调，实参与声明的 type
 * 必然一致，故擦除在运行时是安全的。
 */
export function defineNode<K extends BlockEnum>(def: NodeDefinition<K>): AnyNodeDefinition {
  return {
    ...def,
    formSchema: def.formSchema ?? NODE_FORM_SCHEMAS[def.type],
    serialize: def.serialize ?? ((data) => data),
    deserialize: def.deserialize ?? ((data) => data),
    migrate: def.migrate ?? identityMigrate,
    create:
      def.create ??
      ((position, id) => ({
        id,
        type: def.type,
        position,
        data: { title: def.meta.title, desc: '', type: def.type, ...def.defaults?.() },
      })),
  } as unknown as AnyNodeDefinition
}

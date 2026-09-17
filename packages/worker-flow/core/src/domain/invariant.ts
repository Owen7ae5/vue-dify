/**
 * 用于表达「类型系统看不见、但调用方代码保证成立」的不变量。
 *
 * 存在的意义是替代 `!`：两者表达的意思相同，但失败行为差别很大。`!` 在假设被打破时
 * 会让 undefined 静默流向下游，最终在离现场很远的地方炸出
 * `Cannot read properties of undefined`，堆栈里已经看不出是哪个 key 缺失；
 * 这里则在原地抛出带 key 的错误，把排查距离压缩到一行。
 *
 * 注意它不是「补 null 分支」的替身：如果某处的值**真的可能**缺失，应当写正常的
 * 业务分支去处理，而不是用这个函数把可能性伪装成不可能。
 */

export function assertPresent<T>(value: T | null | undefined, what: string): T {
  if (value == null) throw new Error(`不变量被破坏：${what} 不存在`)
  return value
}

/**
 * `map.get(key)` 的收窄版本，用于「先按集合建表、再用同一批 key 读回」的场景。
 */
export function mustGet<K, V>(map: Map<K, V>, key: K, what: string): V {
  return assertPresent(map.get(key), `${what}（key=${String(key)}）`)
}

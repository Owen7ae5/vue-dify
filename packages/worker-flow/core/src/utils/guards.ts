/**
 * 面向不可信输入（导入的 YAML、JSON.parse 的结果、外部传入的 unknown）的类型守卫。
 *
 * 单独成模块是为了避免各处重复实现，也为了统一一个容易踩的坑：内置 Array.isArray 的
 * 签名是 `(arg: any) => arg is any[]`，会把 unknown 收窄成 any[] 并让 any 泄漏到下游。
 */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value)
}

/**
 * 判断 `after` 相对 `before` 是否有任何一项换了引用，用于不可变映射后的变更检测。
 *
 * 存在的意义是替掉「在 `.map()` 回调里给外部 `let changed` 赋值」的累加器写法。
 * 那种写法除了让 `.map` 带上副作用之外，还有个更隐蔽的问题：TypeScript 的控制流分析
 * 不追踪回调内的赋值，`changed` 在使用处仍被视为字面量 `false`，于是
 * `changed ? next : before` 被静态判定为恒假分支——类型信息与运行时行为不一致，
 * 既误导读者也误导 lint 规则。改成事后比较引用，静态与运行时的结论就一致了。
 *
 * 两者语义等价：累加器置真的时机正是回调返回新对象的时机。
 */
export function anyReplaced<T>(before: readonly T[], after: readonly T[]): boolean {
  return after.some((item, index) => item !== before[index])
}

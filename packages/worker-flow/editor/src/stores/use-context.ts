import { hasInjectionContext, inject, provide, type InjectionKey } from 'vue'

type ContextName = string | { name: string; key: string | symbol }

/** Any composable-like function, described without `any`. */
type AnyFn = (...args: never[]) => unknown

type ContextProvider<T> = T extends AnyFn ? T : (value: T) => T

type ContextConsumer<Context> = <N extends string | null | undefined = undefined>(
  consumerName?: N,
  defaultValue?: Context,
) => N extends null | undefined ? Context | null : Context

/**
 * Creates a context provider and consumer pair.
 *
 * @param contextName - The name of the context. This can be a string or an object with a `name` and `key` property.
 * @param composable - An optional composable function that returns the context value. If not provided, the context
 *   value will be the first argument passed to the provider.
 */
export default function useContext<T>(
  contextName: ContextName,
): [ContextProvider<T>, ContextConsumer<T>]
export default function useContext<C extends AnyFn>(
  contextName: ContextName,
  composable: C,
): [ContextProvider<C>, ContextConsumer<ReturnType<C>>]
export default function useContext<T>(
  contextName: ContextName,
  composable?: AnyFn,
): [ContextProvider<T>, ContextConsumer<T>] {
  type Context = T

  const name = typeof contextName === 'string' ? contextName : contextName.name

  const key = (
    typeof contextName === 'string' ? Symbol(contextName) : contextName.key
  ) as InjectionKey<Context>

  /**
   * Injects the context value.
   *
   * @param consumerName - The name of the component that is consuming the context. If provided, the component must
   *   be used within the context provider.
   * @param defaultValue - The default value to return if the context is not provided.
   * @returns The context value.
   */
  const useInject = ((consumerName?: string | null, defaultValue?: Context) => {
    const value = (
      hasInjectionContext() ? inject(key, defaultValue) : defaultValue
    ) ?? null

    if (consumerName != null && value === null) {
      throw new Error(`\`${consumerName}\` must be used within \`${name}\``)
    }

    return value
  }) as ContextConsumer<Context>

  const useProvide = ((...args: unknown[]) => {
    const value = (composable ? composable(...(args as never[])) : args[0]) as Context

    provide(key, value)

    return value
  }) as ContextProvider<T>

  return [useProvide, useInject]
}

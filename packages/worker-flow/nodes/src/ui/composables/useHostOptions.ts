import { ref, watchEffect, toValue, type MaybeRefOrGetter } from 'vue'
import type { WorkflowHostOption } from '@mg/worker-flow-nodes/core/host'

/**
 * 统一封装宿主异步选项加载。
 *
 * - `loader` 为 undefined（宿主未注入该接口）时 options 保持空数组，
 *   调用方可据此判断是否退化为文本输入。
 * - 加载失败时静默保持空数组，不向画布抛错。
 */
export function useHostOptions(
  loaderSource: MaybeRefOrGetter<(() => Promise<WorkflowHostOption[]>) | undefined>,
) {
  const options = ref<WorkflowHostOption[]>([])
  const loading = ref(false)
  const hasLoader = ref(false)

  watchEffect(() => {
    const loader = toValue(loaderSource)
    hasLoader.value = loader !== undefined
    if (!loader) {
      options.value = []
      return
    }

    // 异步加载
    void (async () => {
      loading.value = true
      try {
        options.value = await loader()
      } catch {
        options.value = [] // 静默：保持空列表，面板退化为文本输入
      } finally {
        loading.value = false
      }
    })()
  })

  return { options, loading, hasLoader }
}

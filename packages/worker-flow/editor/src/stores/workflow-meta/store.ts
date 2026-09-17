import { reactive, ref } from 'vue'
import useContext from '@mg/worker-flow-editor/stores/use-context'
import { AppMode } from '@mg/worker-flow-core/types/workflow'
import type {
  WorkflowDependency,
  WorkflowFeatures,
  WorkflowVariable,
} from '@mg/worker-flow-core/types/workflow'
import type { HydrateOptions } from './index.type'

/**
 * 工作流元数据：名称、图标、模式、变量池、依赖。
 * 不依赖 canvas / chrome / history。
 */
export function createWorkflowMetaStore(markDirty?: () => void) {
  const appName = ref('示例工作流')
  const appDescription = ref<string>()
  const appIcon = ref<string>()
  const appIconType = ref<string>()
  const appIconBackground = ref<string>()
  const useIconAsAnswerIcon = ref(false)
  const appMode = ref<AppMode>(AppMode.Workflow)
  const environmentVariables = ref<WorkflowVariable[]>([])
  const conversationVariables = ref<WorkflowVariable[]>([])
  const features = ref<WorkflowFeatures>({})
  const dependencies = ref<WorkflowDependency[]>([])

  function notifyDirty() {
    markDirty?.()
  }

  function setAppName(name: string) {
    appName.value = name
    notifyDirty()
  }

  function setAppDescription(description: string) {
    appDescription.value = description
    notifyDirty()
  }

  function setAppIcon(icon: string) {
    appIcon.value = icon
    notifyDirty()
  }

  function setAppIconType(iconType: string) {
    appIconType.value = iconType
    notifyDirty()
  }

  function setAppIconBackground(iconBackground: string) {
    appIconBackground.value = iconBackground
    notifyDirty()
  }

  function setUseIconAsAnswerIcon(use: boolean) {
    useIconAsAnswerIcon.value = use
    notifyDirty()
  }

  function setAppMode(mode: AppMode) {
    appMode.value = mode
    notifyDirty()
  }

  function setEnvironmentVariables(next: WorkflowVariable[]) {
    environmentVariables.value = next
    notifyDirty()
  }

  function setConversationVariables(next: WorkflowVariable[]) {
    conversationVariables.value = next
    notifyDirty()
  }

  function setFeatures(next: WorkflowFeatures) {
    features.value = next
    notifyDirty()
  }

  function setDependencies(next: WorkflowDependency[]) {
    dependencies.value = next
    notifyDirty()
  }

  function hydrateMeta(options?: HydrateOptions) {
    if (options?.name !== undefined) appName.value = options.name
    if (options?.description !== undefined) appDescription.value = options.description
    if (options?.icon !== undefined) appIcon.value = options.icon
    if (options?.icon_type !== undefined) appIconType.value = options.icon_type
    if (options?.icon_background !== undefined) appIconBackground.value = options.icon_background
    if (options?.use_icon_as_answer_icon !== undefined)
      useIconAsAnswerIcon.value = options.use_icon_as_answer_icon
    if (options?.mode !== undefined) appMode.value = options.mode
    if (options?.environmentVariables !== undefined)
      environmentVariables.value = options.environmentVariables
    if (options?.conversationVariables !== undefined)
      conversationVariables.value = options.conversationVariables
    if (options?.features !== undefined) features.value = options.features
    if (options?.dependencies !== undefined) dependencies.value = options.dependencies
  }

  return reactive({
    appName,
    appDescription,
    appIcon,
    appIconType,
    appIconBackground,
    useIconAsAnswerIcon,
    appMode,
    environmentVariables,
    conversationVariables,
    features,
    dependencies,
    setAppName,
    setAppDescription,
    setAppIcon,
    setAppIconType,
    setAppIconBackground,
    setUseIconAsAnswerIcon,
    setAppMode,
    setEnvironmentVariables,
    setConversationVariables,
    setFeatures,
    setDependencies,
    hydrateMeta,
  })
}

const [provideWorkflowMetaStore, injectWorkflowMetaStore] = useContext(
  { name: 'WorkflowMetaStore', key: Symbol.for('mg.wf.WorkflowMetaStore') },
  createWorkflowMetaStore,
)

export const useProvideWorkflowMetaStore = provideWorkflowMetaStore

export function peekWorkflowMetaStore() {
  return injectWorkflowMetaStore()
}

export function useWorkflowMetaStore() {
  return injectWorkflowMetaStore('useWorkflowMetaStore')
}

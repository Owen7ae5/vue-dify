<script setup lang="ts">
import { WorkflowConfigProvider, resolveInitialTheme, ThemeMode } from '@mg/worker-flow-editor'
import { ref, watch } from 'vue'
import { report } from './lib/report'
import PlaygroundBody from './PlaygroundBody.vue'

const theme = ref(resolveInitialTheme())

watch(
  theme,
  (next) => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next === ThemeMode.Dark)
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('wf-theme', next)
      } catch {
        /* ignore quota / private mode */
      }
    }
  },
  { immediate: true },
)
</script>

<template>
  <WorkflowConfigProvider v-model:theme="theme" :report="report">
    <PlaygroundBody />
  </WorkflowConfigProvider>
</template>

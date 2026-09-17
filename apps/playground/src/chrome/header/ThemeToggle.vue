<script setup lang="ts">
import { MoonIcon, SunIcon } from '@lucide/vue'
import { ElButton, ElTooltip } from 'element-plus'
import { ThemeMode, useWorkflowTheme } from '@mg/worker-flow-editor'

const { isDark, setTheme } = useWorkflowTheme()

function choose(next: typeof ThemeMode.Light | typeof ThemeMode.Dark) {
  setTheme(next)
}
</script>

<template>
  <div class="theme-toggle" role="group" aria-label="主题切换">
    <span class="theme-toggle__thumb" :class="{ 'theme-toggle__thumb--dark': isDark }" />
    <ElTooltip content="浅色" placement="bottom" :show-after="180">
      <ElButton
        native-type="button"
        text
        class="theme-toggle__opt"
        :class="{ 'theme-toggle__opt--on': !isDark }"
        aria-label="切换到浅色主题"
        @click="choose(ThemeMode.Light)"
      >
        <SunIcon :size="15" :stroke-width="1.75" aria-hidden="true" />
      </ElButton>
    </ElTooltip>
    <ElTooltip content="深色" placement="bottom" :show-after="180">
      <ElButton
        native-type="button"
        text
        class="theme-toggle__opt"
        :class="{ 'theme-toggle__opt--on': isDark }"
        aria-label="切换到深色主题"
        @click="choose(ThemeMode.Dark)"
      >
        <MoonIcon :size="15" :stroke-width="1.75" aria-hidden="true" />
      </ElButton>
    </ElTooltip>
  </div>
</template>

<style lang="scss" scoped>
.theme-toggle {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  width: 72px;
  height: 34px;
  padding: 3px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--el-fill-color);

  &__thumb {
    position: absolute;
    top: 3px;
    left: 3px;
    width: calc(50% - 3px);
    height: calc(100% - 6px);
    border-radius: 999px;
    background: var(--el-bg-color);
    box-shadow: var(--el-box-shadow-light);
    transition: transform 0.2s ease-out;

    &--dark {
      transform: translateX(100%);
    }
  }

  &__opt {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    min-height: 0;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--el-text-color-secondary);

    &--on {
      color: var(--el-color-primary);
    }
  }
}
</style>

<script setup lang="ts">
import { ElButton } from 'element-plus'
defineProps<{
  open: boolean
}>()
defineEmits<{
  close: []
}>()
defineOptions({
  name: 'ConversationVariablesTips',
})
</script>

<template>
  <div v-if="open" class="conversation-variables-tips">
    <span class="conversation-variables-tips__badge">TIPS</span>
    <p>
      会话变量用于存储 LLM
      需要的上下文信息，可被读写。例如对话中的用户偏好；用变量赋值节点写入，在后续节点读取。
    </p>
    <ElButton
      native-type="button"
      text
      size="small"
      class="conversation-variables-tips__close"
      aria-label="关闭提示"
      @click="$emit('close')"
    >
      ×
    </ElButton>
  </div>
</template>

<style lang="scss" scoped>
.conversation-variables-tips {
  position: relative;
  padding: 12px;
  border-radius: 12px;
  background: color-mix(in oklch, var(--el-color-primary) 12%, var(--el-bg-color));

  p {
    margin: 8px 0 0;
    padding-right: 20px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }

  &__badge {
    display: inline-block;
    padding: 2px 6px;
    border: 1px solid var(--el-border-color);
    border-radius: 4px;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: var(--el-text-color-secondary);
  }

  &__close {
    position: absolute;
    top: 6px;
    right: 6px;
    width: 24px;
    height: 24px;
    margin: 0;
    font-size: 16px;
    color: var(--el-text-color-secondary);
  }
}
</style>

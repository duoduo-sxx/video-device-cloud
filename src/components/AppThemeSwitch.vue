<template>
  <el-tooltip :content="isDark ? '切换到亮色模式' : '切换到暗色模式'" placement="bottom">
    <el-button link class="app-theme-switch" @click="toggleTheme">
      <el-icon :size="18">
        <component :is="isDark ? 'Sunny' : 'Moon'" />
      </el-icon>
    </el-button>
  </el-tooltip>
</template>

<script setup lang="ts">
import { useTheme } from '@/composables/useTheme'

defineOptions({ name: 'AppThemeSwitch' })

const { isDark, toggleTheme } = useTheme()
</script>

<style scoped lang="scss">
.app-theme-switch {
  color: var(--text-regular);
  font-size: 18px;
  &:hover {
    color: var(--color-primary);
  }
}
</style>

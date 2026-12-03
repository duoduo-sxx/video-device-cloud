<template>
  <el-breadcrumb class="breadcrumb" separator="/">
    <el-breadcrumb-item :to="{ path: '/dashboard' }">首页</el-breadcrumb-item>
    <el-breadcrumb-item v-for="(item, i) in items" :key="i">
      {{ item }}
    </el-breadcrumb-item>
  </el-breadcrumb>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

defineOptions({ name: 'Breadcrumb' })

const route = useRoute()

const items = computed(() => {
  const matched = route.matched.filter((m) => m.meta?.title && m.path !== '/dashboard')
  const titles = matched.map((m) => m.meta!.title as string)
  // 详情页补充当前位置
  const current = route.meta?.title as string | undefined
  if (current && titles[titles.length - 1] !== current) titles.push(current)
  return Array.from(new Set(titles))
})
</script>

<style scoped lang="scss">
.breadcrumb {
  font-size: 13px;
  :deep(.el-breadcrumb__inner) {
    color: var(--text-secondary);
    font-weight: 400;
  }
  :deep(.el-breadcrumb__item:last-child .el-breadcrumb__inner) {
    color: var(--text-primary);
    font-weight: 500;
  }
}
</style>

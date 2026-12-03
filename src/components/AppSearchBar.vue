<template>
  <div class="app-search-bar" :class="{ 'is-collapsed': collapsed && collapsible }">
    <el-form :model="{}" label-width="auto" class="app-search-bar__form" @submit.prevent>
      <div class="app-search-bar__fields">
        <slot />
      </div>
      <div class="app-search-bar__actions">
        <el-button type="primary" :loading="loading" @click="$emit('search')">
          <el-icon><Search /></el-icon>
          <span>查询</span>
        </el-button>
        <el-button @click="$emit('reset')">
          <el-icon><RefreshLeft /></el-icon>
          <span>重置</span>
        </el-button>
        <el-button v-if="collapsible" link type="primary" @click="collapsed = !collapsed">
          {{ collapsed ? '展开' : '收起' }}
          <el-icon><component :is="collapsed ? 'ArrowDown' : 'ArrowUp'" /></el-icon>
        </el-button>
      </div>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

defineOptions({ name: 'AppSearchBar' })

withDefaults(
  defineProps<{
    loading?: boolean
    collapsible?: boolean
    defaultCollapsed?: boolean
  }>(),
  {
    loading: false,
    collapsible: true,
    defaultCollapsed: true
  }
)

defineEmits<{ (e: 'search'): void; (e: 'reset'): void }>()

const collapsed = ref(true)
</script>

<style scoped lang="scss">
.app-search-bar {
  @include card;
  padding: 16px 20px 4px;
  margin-bottom: 16px;
}
.app-search-bar__form {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}
.app-search-bar__fields {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  min-width: 0;
}
.app-search-bar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 12px;
  margin-left: auto;
  flex-shrink: 0;
}
.app-search-bar.is-collapsed .app-search-bar__fields {
  max-height: 47px;
  overflow: hidden;
}
</style>

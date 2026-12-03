<template>
  <div class="navbar">
    <div class="navbar__left">
      <el-button link class="collapse-btn" @click="appStore.toggleSidebar">
        <el-icon :size="18">
          <component :is="appStore.sidebarCollapsed ? 'Expand' : 'Fold'" />
        </el-icon>
      </el-button>
      <Breadcrumb />
    </div>

    <div class="navbar__right">
      <ProductLineSwitcher />
      <el-divider direction="vertical" />
      <NotificationCenter />
      <AppThemeSwitch />
      <el-divider direction="vertical" />
      <UserDropdown />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAppStore } from '@/stores/modules/app'
import Breadcrumb from './Breadcrumb.vue'
import ProductLineSwitcher from './ProductLineSwitcher.vue'
import NotificationCenter from './NotificationCenter.vue'
import UserDropdown from './UserDropdown.vue'

defineOptions({ name: 'NavBar' })

const appStore = useAppStore()
</script>

<style scoped lang="scss">
.navbar {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px 0 8px;
  gap: 12px;
}
.navbar__left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}
.navbar__right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.collapse-btn {
  color: var(--text-regular);
  font-size: 18px;
  &:hover {
    color: var(--color-primary);
  }
}
</style>

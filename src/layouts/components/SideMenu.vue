<template>
  <div class="side-menu">
    <div class="side-menu__logo" @click="router.push('/dashboard')">
      <img src="@/assets/images/logo.svg" alt="logo" class="logo-img" />
      <span v-show="!appStore.sidebarCollapsed" class="logo-text">{{ appStore.systemShortName }}</span>
    </div>

    <el-scrollbar class="side-menu__scroll">
      <el-menu
        :default-active="activeMenu"
        :collapse="appStore.sidebarCollapsed"
        :collapse-transition="false"
        unique-opened
        router
        class="side-menu__menu"
      >
        <template v-for="item in menus" :key="item.path">
          <!-- 无子菜单 -->
          <el-menu-item v-if="!item.children.length" :index="item.path">
            <el-icon><component :is="item.icon" /></el-icon>
            <template #title>{{ item.title }}</template>
          </el-menu-item>

          <!-- 有子菜单 -->
          <el-sub-menu v-else :index="item.path">
            <template #title>
              <el-icon><component :is="item.icon" /></el-icon>
              <span>{{ item.title }}</span>
            </template>
            <el-menu-item v-for="child in item.children" :key="child.path" :index="child.path">
              <el-icon><component :is="child.icon" /></el-icon>
              <template #title>{{ child.title }}</template>
            </el-menu-item>
          </el-sub-menu>
        </template>
      </el-menu>
    </el-scrollbar>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '@/stores/modules/app'
import { useUserStore } from '@/stores/modules/user'
import { asyncRoutes } from '@/router/routes'
import { buildMenu, filterRoutesByRole } from '@/router/menu'

defineOptions({ name: 'SideMenu' })

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const userStore = useUserStore()

const menus = computed(() => {
  const roleCodes = userStore.roles.map((r) => r.code)
  const accessible = filterRoutesByRole(asyncRoutes, roleCodes.length ? roleCodes : ['SUPER_ADMIN'])
  return buildMenu(accessible)
})

const activeMenu = computed(() => (route.meta?.activeMenu as string) || route.path)
</script>

<style scoped lang="scss">
.side-menu {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.side-menu__logo {
  height: var(--navbar-height);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  cursor: pointer;
  border-bottom: 1px solid var(--border-color-light);
  flex-shrink: 0;
  overflow: hidden;

  .logo-img {
    width: 30px;
    height: 30px;
    flex-shrink: 0;
  }
  .logo-text {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
    white-space: nowrap;
    @include text-ellipsis(1);
  }
}
.side-menu__scroll {
  flex: 1;
  min-height: 0;
}
.side-menu__menu {
  border-right: none;
  padding: 8px 8px 24px;

  :deep(.el-menu-item),
  :deep(.el-sub-menu__title) {
    height: 42px;
    line-height: 42px;
    border-radius: 8px;
    margin-bottom: 2px;
    color: var(--text-regular);

    &:hover {
      background: var(--bg-hover);
      color: var(--color-primary);
    }
  }
  :deep(.el-menu-item.is-active) {
    background: var(--color-primary-soft);
    color: var(--color-primary);
    font-weight: 500;
  }
  :deep(.el-sub-menu.is-active > .el-sub-menu__title) {
    color: var(--color-primary);
  }
}
</style>

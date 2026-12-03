<template>
  <div class="layout" :class="{ 'is-collapsed': appStore.sidebarCollapsed }">
    <aside class="layout__sidebar">
      <SideMenu />
    </aside>
    <div class="layout__main">
      <header class="layout__navbar">
        <NavBar />
      </header>
      <TagsView />
      <main class="layout__content">
        <router-view v-slot="{ Component, route }">
          <transition name="fade-transform" mode="out-in">
            <keep-alive :include="cachedViews">
              <component :is="Component" :key="route.fullPath" />
            </keep-alive>
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useAppStore } from '@/stores/modules/app'
import { useTagsViewStore } from '@/stores/modules/tagsView'
import SideMenu from './components/SideMenu.vue'
import NavBar from './components/NavBar.vue'
import TagsView from './components/TagsView.vue'

defineOptions({ name: 'DefaultLayout' })

const appStore = useAppStore()
const tagsStore = useTagsViewStore()

const cachedViews = computed(() => tagsStore.cachedViews)

onMounted(() => {
  appStore.initTheme()
})
</script>

<style scoped lang="scss">
.layout {
  display: flex;
  height: 100%;
  width: 100%;
  background: var(--bg-body);
  overflow: hidden;
}
.layout__sidebar {
  width: var(--sidebar-width);
  flex-shrink: 0;
  transition: width 0.25s;
  background: var(--bg-container);
  border-right: 1px solid var(--border-color-light);
  height: 100%;
  overflow: hidden;
}
.layout.is-collapsed .layout__sidebar {
  width: var(--sidebar-width-collapsed);
}
.layout__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  height: 100%;
}
.layout__navbar {
  height: var(--navbar-height);
  flex-shrink: 0;
  background: var(--bg-container);
  border-bottom: 1px solid var(--border-color-light);
}
.layout__content {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
</style>

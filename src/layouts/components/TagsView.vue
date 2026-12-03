<template>
  <div class="tags-view">
    <el-scrollbar class="tags-view__scroll">
      <div class="tags-view__inner">
        <div
          v-for="tag in tagsStore.visitedViews"
          :key="tag.path"
          class="tag-item"
          :class="{ active: tag.path === route.path }"
          @click="goTag(tag)"
          @contextmenu.prevent="openMenu(tag, $event)"
        >
          <span class="tag-dot" />
          <span class="tag-title">{{ tag.title }}</span>
          <el-icon v-if="!tag.affix" class="tag-close" @click.stop="closeTag(tag)"><Close /></el-icon>
        </div>
      </div>
    </el-scrollbar>

    <div class="tags-view__actions">
      <el-tooltip content="刷新当前页" placement="bottom">
        <el-button link @click="refreshCurrent">
          <el-icon><Refresh /></el-icon>
        </el-button>
      </el-tooltip>
      <el-dropdown trigger="click" @command="onCommand">
        <el-button link>
          <el-icon><MoreFilled /></el-icon>
        </el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="closeOthers">关闭其他</el-dropdown-item>
            <el-dropdown-item command="closeAll">关闭全部</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>

    <ul v-show="contextMenu.visible" :style="{ left: `${contextMenu.left}px`, top: `${contextMenu.top}px` }" class="context-menu">
      <li @click="refreshTag(contextMenu.tag!)">刷新页面</li>
      <li v-if="!contextMenu.tag?.affix" @click="closeTag(contextMenu.tag!)">关闭标签</li>
      <li @click="closeOthers(contextMenu.tag!)">关闭其他</li>
      <li @click="closeAll">关闭全部</li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, reactive, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTagsViewStore, type TagView } from '@/stores/modules/tagsView'

defineOptions({ name: 'TagsView' })

const route = useRoute()
const router = useRouter()
const tagsStore = useTagsViewStore()

const contextMenu = reactive<{ visible: boolean; left: number; top: number; tag: TagView | null }>({
  visible: false,
  left: 0,
  top: 0,
  tag: null
})

function goTag(tag: TagView): void {
  if (tag.path !== route.path) router.push(tag.fullPath)
}

function closeTag(tag: TagView): void {
  const wasActive = tag.path === route.path
  tagsStore.delView(tag)
  if (wasActive) {
    const last = tagsStore.visitedViews[tagsStore.visitedViews.length - 1]
    router.push(last ? last.fullPath : '/dashboard')
  }
}

function closeOthers(tag: TagView): void {
  tagsStore.delOthers(tag)
  router.push(tag.fullPath)
}

function closeAll(): void {
  tagsStore.delAll()
  const last = tagsStore.visitedViews[tagsStore.visitedViews.length - 1]
  router.push(last ? last.fullPath : '/dashboard')
}

function openMenu(tag: TagView, e: MouseEvent): void {
  contextMenu.tag = tag
  contextMenu.left = e.clientX - 4
  contextMenu.top = e.clientY - 6
  contextMenu.visible = true
}

function refreshTag(tag: TagView): void {
  tagsStore.refreshView(tag)
  if (tag.path !== route.path) router.push(tag.fullPath)
  else router.replace({ path: `/redirect${route.fullPath}` }).catch(() => router.go(0))
  contextMenu.visible = false
}

function refreshCurrent(): void {
  const current = tagsStore.visitedViews.find((v) => v.path === route.path)
  if (current) refreshTag(current)
  else router.go(0)
}

function onCommand(cmd: string): void {
  const current = tagsStore.visitedViews.find((v) => v.path === route.path)
  if (cmd === 'closeOthers' && current) closeOthers(current)
  if (cmd === 'closeAll') closeAll()
}

function closeMenu(): void {
  contextMenu.visible = false
}

watch(
  () => route.fullPath,
  () => {
    if (route.path !== '/login' && route.meta?.title) tagsStore.addView(route)
  },
  { immediate: true }
)

onMounted(() => document.addEventListener('click', closeMenu))
onUnmounted(() => document.removeEventListener('click', closeMenu))
</script>

<style scoped lang="scss">
.tags-view {
  height: var(--tagsview-height);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  background: var(--bg-container);
  border-bottom: 1px solid var(--border-color-light);
  padding: 0 12px;
  gap: 8px;
  position: relative;
}
.tags-view__scroll {
  flex: 1;
  min-width: 0;
}
.tags-view__inner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 0;
  white-space: nowrap;
}
.tag-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  font-size: 12px;
  color: var(--text-regular);
  cursor: pointer;
  background: var(--bg-container);
  transition: all 0.2s;
  flex-shrink: 0;

  .tag-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--text-placeholder);
  }
  .tag-close {
    font-size: 12px;
    border-radius: 50%;
    &:hover {
      background: var(--bg-hover);
      color: var(--color-danger);
    }
  }
  &:hover {
    color: var(--color-primary);
    border-color: var(--color-primary-light);
  }
  &.active {
    background: var(--color-primary);
    border-color: var(--color-primary);
    color: #fff;

    .tag-dot {
      background: #fff;
    }
    .tag-close:hover {
      background: rgba(255, 255, 255, 0.25);
      color: #fff;
    }
  }
}
.tags-view__actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
  border-left: 1px solid var(--border-color-light);
  padding-left: 8px;
  color: var(--text-regular);
}
.context-menu {
  position: fixed;
  z-index: 3000;
  margin: 0;
  padding: 4px;
  list-style: none;
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  box-shadow: var(--shadow-md);
  font-size: 13px;

  li {
    padding: 7px 14px;
    border-radius: 6px;
    cursor: pointer;
    color: var(--text-regular);
    &:hover {
      background: var(--bg-hover);
      color: var(--color-primary);
    }
  }
}
</style>

// ============================================================
// 标签页状态
// ============================================================
import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'

export interface TagView {
  path: string
  fullPath: string
  name: string
  title: string
  affix: boolean
  keepAlive: boolean
}

export const useTagsViewStore = defineStore('tagsView', () => {
  const visitedViews = ref<TagView[]>([])
  const cachedViews = ref<string[]>([])

  function addView(route: RouteLocationNormalized): void {
    const title = (route.meta?.title as string) || '未命名页面'
    if (!route.name) return
    const name = String(route.name)
    if (visitedViews.value.some((v) => v.path === route.path)) {
      // 更新 fullPath（处理同路径不同参数）
      const hit = visitedViews.value.find((v) => v.path === route.path)
      if (hit) hit.fullPath = route.fullPath
      return
    }
    visitedViews.value.push({
      path: route.path,
      fullPath: route.fullPath,
      name,
      title,
      affix: Boolean(route.meta?.affix),
      keepAlive: Boolean(route.meta?.keepAlive)
    })
    if (route.meta?.keepAlive && !cachedViews.value.includes(name)) {
      cachedViews.value.push(name)
    }
  }

  function delView(view: TagView): void {
    const index = visitedViews.value.findIndex((v) => v.path === view.path)
    if (index > -1) visitedViews.value.splice(index, 1)
    const ci = cachedViews.value.indexOf(view.name)
    if (ci > -1) cachedViews.value.splice(ci, 1)
  }

  function delOthers(view: TagView): void {
    visitedViews.value = visitedViews.value.filter((v) => v.affix || v.path === view.path)
  }

  function delAll(): void {
    visitedViews.value = visitedViews.value.filter((v) => v.affix)
  }

  function refreshView(view: TagView): void {
    const i = cachedViews.value.indexOf(view.name)
    if (i > -1) cachedViews.value.splice(i, 1)
    setTimeout(() => {
      if (!cachedViews.value.includes(view.name)) cachedViews.value.push(view.name)
    }, 60)
  }

  function reset(): void {
    visitedViews.value = []
    cachedViews.value = []
  }

  return { visitedViews, cachedViews, addView, delView, delOthers, delAll, refreshView, reset }
})

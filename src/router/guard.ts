// ============================================================
// 路由守卫：登录态校验 + 动态路由注入 + 权限校验
// ------------------------------------------------------------
// ⚠️ 依赖倒置：本模块 **不导入** router 单例，而是由入口显式注入。
// 原因：路由表 routes/index.ts → layouts/DefaultLayout.vue →
// components/UserDropdown.vue → 本模块 形成循环依赖链，
// 若在此处 import router 并在模块顶层注册守卫，
// 会在 router/index.ts 完成求值前触发 TDZ 报错：
//   ReferenceError: Cannot access 'router' before initialization
// ============================================================
import type { Router, RouteRecordRaw } from 'vue-router'
import { asyncRoutes, WHITE_LIST } from './routes'
import { filterRoutesByRole } from './menu'
import { useUserStore } from '@/stores/modules/user'
import { useAppStore } from '@/stores/modules/app'
import { platform } from '@/platform'

let routesInjected = false

/** 重置动态路由注入状态（退出登录 / 切换账号时调用） */
export function resetRouteState(): void {
  routesInjected = false
}

function injectRoutes(router: Router, routes: RouteRecordRaw[]): void {
  routes.forEach((route) => {
    router.addRoute(route)
  })
  routesInjected = true
}

/** 注册全局路由守卫（在 app.use(router) 之前调用） */
export function setupRouterGuard(router: Router): void {
  router.beforeEach(async (to, _from, next) => {
    const userStore = useUserStore()
    const appStore = useAppStore()
    const title = (to.meta?.title as string) || ''
    platform.setWindowTitle(title ? `${title} - ${appStore.systemShortName}` : appStore.systemName)

    // 白名单直接放行
    if (WHITE_LIST.includes(to.path)) {
      if (to.path === '/login' && userStore.token) {
        next({ path: '/' })
        return
      }
      next()
      return
    }

    // 未登录
    if (!userStore.token) {
      next({ path: '/login', query: { redirect: to.fullPath } })
      return
    }

    // 已登录但未拉取用户信息 -> 拉取并注入动态路由
    if (!routesInjected || !userStore.userInfo) {
      try {
        await userStore.fetchProfile()
        const accessible = filterRoutesByRole(asyncRoutes, userStore.roles.map((r) => r.code))
        injectRoutes(router, accessible)
        next({ ...to, replace: true })
      } catch {
        userStore.logout()
        resetRouteState()
        next({ path: '/login', query: { redirect: to.fullPath } })
      }
      return
    }

    // 页面级权限校验
    const routeRoles = to.meta?.roles as string[] | undefined
    if (routeRoles && routeRoles.length) {
      const codes = userStore.roles.map((r) => r.code)
      if (!codes.includes('SUPER_ADMIN') && !codes.some((c) => routeRoles.includes(c))) {
        next({ path: '/403' })
        return
      }
    }

    next()
  })

  router.afterEach(() => {
    // 预留：关闭进度条
  })
}

// ============================================================
// 菜单生成：根据角色过滤异步路由并生成菜单树
// ============================================================
import type { RouteRecordRaw } from 'vue-router'

export interface MenuItem {
  path: string
  title: string
  icon: string
  menuId: string
  children: MenuItem[]
}

/** 判断角色是否可访问该路由 */
export function canAccess(route: RouteRecordRaw, roleCodes: string[]): boolean {
  const roles = route.meta?.roles
  if (!roles || roles.length === 0) return true
  if (roleCodes.includes('SUPER_ADMIN')) return true
  return roleCodes.some((c) => roles.includes(c))
}

/** 过滤路由树（保留有权限且未隐藏的节点） */
export function filterRoutesByRole(routes: RouteRecordRaw[], roleCodes: string[]): RouteRecordRaw[] {
  const result: RouteRecordRaw[] = []
  routes.forEach((route) => {
    if (!canAccess(route, roleCodes)) return
    const copy: RouteRecordRaw = { ...route }
    if (copy.children && copy.children.length) {
      const children = copy.children.filter((c) => canAccess(c, roleCodes))
      if (children.length === 0 && !copy.component) return
      copy.children = children
    }
    result.push(copy)
  })
  return result
}

/** 由路由生成侧边菜单 */
export function buildMenu(routes: RouteRecordRaw[], basePath = ''): MenuItem[] {
  const menu: MenuItem[] = []
  routes.forEach((route) => {
    if (route.meta?.hidden) return
    const fullPath = route.path.startsWith('/')
      ? route.path
      : `${basePath.replace(/\/$/, '')}/${route.path}`.replace(/\/+/g, '/')

    const children = route.children ? buildMenu(route.children, fullPath) : []
    const hasSingleChildWithComponent = children.length === 1 && !route.meta?.title

    if (route.meta?.title && (children.length > 0 || route.component)) {
      menu.push({
        path: route.path.startsWith('/') ? route.path : fullPath,
        title: route.meta.title,
        icon: (route.meta.icon as string) || 'Menu',
        menuId: (route.meta.menuId as string) || '',
        children: children.length === 1 && hasSingleChildWithComponent ? children[0].children : children
      })
    } else if (!route.meta?.title && children.length) {
      menu.push(...children)
    }
  })
  return menu
}

import 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    /** 菜单标题 */
    title?: string
    /** 菜单图标（Element Plus 图标组件名） */
    icon?: string
    /** 允许访问的角色码 */
    roles?: string[]
    /** 是否在菜单中隐藏 */
    hidden?: boolean
    /** 是否缓存组件 */
    keepAlive?: boolean
    /** 标签页是否固定 */
    affix?: boolean
    /** 菜单权限 ID（用于角色权限配置） */
    menuId?: string
    /** 页面级权限码 */
    permission?: string
    /** 详情页高亮的父菜单路径 */
    activeMenu?: string
  }
}

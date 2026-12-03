// ============================================================
// 路由实例
// 必须使用 Hash 模式：保证桌面端 file:// 协议下可用
// ============================================================
import { createRouter, createWebHashHistory } from 'vue-router'
import { constantRoutes } from './routes'

const router = createRouter({
  history: createWebHashHistory(),
  routes: constantRoutes,
  scrollBehavior: () => ({ top: 0 })
})

export default router

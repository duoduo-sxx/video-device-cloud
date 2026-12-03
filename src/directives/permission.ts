// ============================================================
// v-permission 指令：无权限时隐藏元素
// 用法：<el-button v-permission="'device:list:create'">新增</el-button>
// ------------------------------------------------------------
// ⚠️ 实现说明：必须用 display:none 隐藏，**绝不能 removeChild**。
// Vue 的 vdom 对命令式删除毫无感知，节点一旦被摘走，vnode 树
// 与真实 DOM 即失同步；此后对该区块的任何 patch 都会在
// parentNode 为空的节点上触发 insertBefore 异常，导致
// router-view 更新中断、页面内容区永久卡死（切换路由无响应）。
// ============================================================
import type { App, Directive, DirectiveBinding } from 'vue'
import { useUserStore } from '@/stores/modules/user'

function check(el: HTMLElement, binding: DirectiveBinding<string | string[]>): void {
  const userStore = useUserStore()
  const value = binding.value
  if (!value) return
  if (!userStore.hasPermission(value)) {
    // 无权限 → 隐藏并阻止交互（保持 DOM 结构完整，vdom 依然一致）
    el.style.display = 'none'
    el.setAttribute('aria-hidden', 'true')
  }
}

export const permissionDirective: Directive<HTMLElement, string | string[]> = {
  mounted: check
}

export function setupDirectives(app: App): void {
  app.directive('permission', permissionDirective)
}

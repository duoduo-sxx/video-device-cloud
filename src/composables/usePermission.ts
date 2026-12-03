// ============================================================
// 权限判断组合式函数
// ============================================================
import { computed } from 'vue'
import { useUserStore } from '@/stores/modules/user'

export function usePermission() {
  const userStore = useUserStore()

  function hasPermission(code?: string | string[]): boolean {
    return userStore.hasPermission(code)
  }

  function hasRole(code: string | string[]): boolean {
    return userStore.hasRole(code)
  }

  function hasAnyPermission(codes: string[]): boolean {
    if (userStore.isSuperAdmin) return true
    return codes.some((c) => userStore.permissionCodes.includes(c))
  }

  return {
    hasPermission,
    hasRole,
    hasAnyPermission,
    isSuperAdmin: computed(() => userStore.isSuperAdmin),
    roleCodes: computed(() => userStore.roles.map((r) => r.code)),
    dataScope: computed(() => userStore.dataScope)
  }
}

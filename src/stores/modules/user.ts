// ============================================================
// 用户与权限状态
// ============================================================
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { authApi } from '@/api/modules/auth'
import { TOKEN_KEY } from '@/api/request'
import { storage } from '@/utils/storage'
import type { User } from '@/types/models'

export interface RoleItem {
  id: string
  code: string
  name: string
  dataScope: string
}

export const useUserStore = defineStore('user', () => {
  const token = ref<string>(storage.get<string>(TOKEN_KEY, '') ?? '')
  const userInfo = ref<User | null>(null)
  const roles = ref<RoleItem[]>([])
  const permissionCodes = ref<string[]>([])
  const menuIds = ref<string[]>([])
  const isSuperAdmin = ref(false)

  const name = computed(() => userInfo.value?.name || '')
  const roleNames = computed(() => roles.value.map((r) => r.name))
  const primaryRoleCode = computed(() => roles.value[0]?.code || '')
  const dataScope = computed(() => userInfo.value?.dataScope || 'SELF')

  function setToken(value: string): void {
    token.value = value
    storage.set(TOKEN_KEY, value)
  }

  /** 判断是否拥有权限码 */
  function hasPermission(code?: string | string[]): boolean {
    if (!code) return true
    if (isSuperAdmin.value) return true
    const codes = Array.isArray(code) ? code : [code]
    return codes.some((c) => permissionCodes.value.includes(c))
  }

  /** 是否拥有任一角色 */
  function hasRole(code: string | string[]): boolean {
    const codes = Array.isArray(code) ? code : [code]
    return roles.value.some((r) => codes.includes(r.code))
  }

  async function login(username: string, password: string): Promise<void> {
    const res = await authApi.login(username, password)
    setToken(res.token)
    userInfo.value = res.user
  }

  async function fetchProfile(): Promise<void> {
    const res = await authApi.profile(token.value)
    userInfo.value = res.user
    roles.value = res.roles
    permissionCodes.value = res.permissionCodes
    menuIds.value = res.menuIds
    isSuperAdmin.value = res.isSuperAdmin
  }

  function logout(): void {
    token.value = ''
    userInfo.value = null
    roles.value = []
    permissionCodes.value = []
    menuIds.value = []
    isSuperAdmin.value = false
    storage.remove(TOKEN_KEY)
  }

  function setUserInfo(user: User): void {
    userInfo.value = user
  }

  return {
    token,
    userInfo,
    roles,
    permissionCodes,
    menuIds,
    isSuperAdmin,
    name,
    roleNames,
    primaryRoleCode,
    dataScope,
    setToken,
    hasPermission,
    hasRole,
    login,
    fetchProfile,
    logout,
    setUserInfo
  }
})

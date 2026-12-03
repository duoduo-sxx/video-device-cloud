// ============================================================
// 认证与工作台 API
// ============================================================
import { get, post, put } from '../request'
import type { User } from '@/types/models'

export interface LoginResult {
  token: string
  user: User
}

export interface ProfileResult {
  user: User
  roles: { id: string; code: string; name: string; dataScope: string }[]
  permissionCodes: string[]
  menuIds: string[]
  isSuperAdmin: boolean
}

export interface DemoAccount {
  username: string
  label: string
  roleCode: string
  roleName: string
  desc: string
  name: string
  deptName: string
}

export const authApi = {
  login: (username: string, password: string) => post<LoginResult>('/auth/login', { username, password }),
  profile: (token: string) => get<ProfileResult>('/auth/profile', { token }),
  logout: () => post<{ success: boolean }>('/auth/logout'),
  demoAccounts: () => get<DemoAccount[]>('/auth/demo-accounts'),
  updateProfile: (data: Record<string, unknown>) => put<User>('/auth/profile', data),
  updatePassword: (data: { oldPassword: string; newPassword: string }) => put<{ success: boolean }>('/auth/password', data)
}

export const dashboardApi = {
  overview: (params?: Record<string, unknown>) => get<Record<string, number | Record<string, number>>>('/dashboard/overview', params),
  charts: () => get<Record<string, unknown>>('/dashboard/charts'),
  todos: () => get<Record<string, unknown>>('/dashboard/todos'),
  alarms: () => get<{ list: Record<string, unknown>[]; counts: { error: number; warning: number; total: number } }>('/dashboard/alarms'),
  quickStats: () => get<Record<string, unknown>>('/dashboard/quick-stats'),
  recentActivity: () => get<{ type: string; title: string; desc: string; time: string; bizId: string }[]>('/dashboard/recent-activity')
}

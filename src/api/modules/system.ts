// ============================================================
// 数据分析 / 系统管理 API
// ============================================================
import { get, post, put, del, getPage } from '../request'
import type {
  User, Role, Department, DictTypeModel, DictItemModel,
  OperationLog, LoginLog, Notification
} from '@/types/models'

export const analysisApi = {
  compat: () => get<Record<string, unknown>>('/analysis/compat'),
  device: () => get<Record<string, unknown>>('/analysis/device'),
  ota: () => get<Record<string, unknown>>('/analysis/ota'),
  workorder: () => get<Record<string, unknown>>('/analysis/workorder'),
  defect: () => get<Record<string, unknown>>('/analysis/defect')
}

export const systemApi = {
  // 用户
  users: (params?: Record<string, unknown>) => getPage<User>('/system/users', params),
  createUser: (data: Record<string, unknown>) => post<User>('/system/users', data),
  updateUser: (id: string, data: Record<string, unknown>) => put<User>(`/system/users/${id}`, data),
  removeUser: (id: string) => del<{ id: string }>(`/system/users/${id}`),
  userAction: (id: string, action: string, extra?: Record<string, unknown>) =>
    post<User & { newPassword?: string }>(`/system/users/${id}/actions`, { action, ...extra }),
  userOptions: () => get<{ id: string; label: string; deptName: string; roleNames: string[] }[]>('/system/options/users'),

  // 角色
  roles: (params?: Record<string, unknown>) => getPage<Role>('/system/roles', params),
  createRole: (data: Record<string, unknown>) => post<Role>('/system/roles', data),
  updateRole: (id: string, data: Record<string, unknown>) => put<Role>(`/system/roles/${id}`, data),
  removeRole: (id: string) => del<{ id: string }>(`/system/roles/${id}`),

  // 部门
  departments: (tree = true) => get<Department[]>('/system/departments', { tree: tree ? 'true' : 'false' }),
  createDept: (data: Record<string, unknown>) => post<Department>('/system/departments', data),
  updateDept: (id: string, data: Record<string, unknown>) => put<Department>(`/system/departments/${id}`, data),
  removeDept: (id: string) => del<{ id: string }>(`/system/departments/${id}`),

  // 字典
  dictTypes: (params?: Record<string, unknown>) => getPage<DictTypeModel>('/system/dict-types', params),
  dictItems: (params?: Record<string, unknown>) => getPage<DictItemModel>('/system/dict-items', params),
  createDictItem: (data: Record<string, unknown>) => post<DictItemModel>('/system/dict-items', data),
  updateDictItem: (id: string, data: Record<string, unknown>) => put<DictItemModel>(`/system/dict-items/${id}`, data),
  removeDictItem: (id: string) => del<{ id: string }>(`/system/dict-items/${id}`),

  // 日志
  operationLogs: (params?: Record<string, unknown>) => getPage<OperationLog>('/system/operation-logs', params),
  loginLogs: (params?: Record<string, unknown>) => getPage<LoginLog>('/system/login-logs', params),

  // 消息
  notifications: (params?: Record<string, unknown>) => getPage<Notification>('/notifications', params),
  notificationDetail: (id: string) => get<Notification>(`/notifications/${id}`),
  markRead: (ids: string[] = []) => post<{ updated: number }>('/notifications/read', { ids }),
  unreadCount: () => get<{ count: number }>('/notifications/unread-count'),

  // 设置与选项
  settings: () => get<Record<string, unknown>>('/system/settings'),
  updateSettings: (data: Record<string, unknown>) => put<Record<string, unknown>>('/system/settings', data),
  statistics: () => get<Record<string, unknown>>('/system/statistics/overview'),
  menuTree: () => get<{ id: string; label: string; children: { id: string; label: string }[] }[]>('/system/options/menus'),
  permissionGroups: () => get<{ group: string; perms: string[] }[]>('/system/options/permissions')
}

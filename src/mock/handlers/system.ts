// ============================================================
// 系统管理 Mock 处理器
// ============================================================
import { createCrud } from './utils'
import type { MockHandler } from '../types'
import { queryList, countBy } from '../helper'
import {
  users, roles, departments, dictTypes, dictItems, operationLogs, loginLogs,
  notifications, customers, devices
} from '../db'
import { listToTree } from '@/utils/tree'
import { pick, randInt, fmt, seq } from '../random'
import type { User, Role, Department, DictItemModel, Notification } from '@/types/models'

const userCrud = createCrud<User>({
  list: users,
  path: '/system/users',
  idPrefix: 'USR',
  searchFields: ['username', 'name', 'phone', 'email', 'deptName'],
  filters: [
    { field: 'deptId', query: 'deptId', type: 'array' },
    { field: 'status', query: 'status', type: 'array' }
  ],
  defaultSort: { field: 'createdAt', order: 'desc' },
  onCreate: (body) => ({
    ...(body as unknown as User),
    id: `USR-${seq(randInt(100, 999))}`,
    avatar: '',
    roleNames: [],
    roleCodes: [],
    lastLoginAt: '',
    lastLoginIp: '',
    createdAt: fmt(new Date())
  }),
  onDelete: (target) => (target.username === 'admin' ? '内置超级管理员账号不允许删除' : null)
})

const roleCrud = createCrud<Role>({
  list: roles,
  path: '/system/roles',
  idPrefix: 'ROLE',
  searchFields: ['code', 'name', 'description'],
  defaultSort: { field: 'sort', order: 'asc' },
  onDelete: (target) => (target.builtin ? '内置角色不允许删除' : null)
})

export const systemHandlers: MockHandler[] = [
  ...userCrud,
  ...roleCrud,

  // 用户动作
  {
    method: 'POST',
    url: '/system/users/:id/actions',
    handler: (ctx) => {
      const u = users.find((x) => x.id === ctx.params.id)
      if (!u) throw new Error('用户不存在')
      const action = ctx.body.action as string
      if (action === 'toggle-status') {
        u.status = u.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE'
      } else if (action === 'reset-password') {
        return { username: u.username, newPassword: 'Xy@' + randInt(100000, 999999) }
      } else if (action === 'assign-roles') {
        const roleIds = (ctx.body.roleIds as string[]) || []
        u.roleIds = roleIds
        u.roleNames = roles.filter((r) => roleIds.includes(r.id)).map((r) => r.name)
        u.roleCodes = roles.filter((r) => roleIds.includes(r.id)).map((r) => r.code)
      }
      return u
    }
  },

  // 组织架构
  {
    method: 'GET',
    url: '/system/departments',
    handler: (ctx) => {
      const tree = listToTree(departments as unknown as (Department & { children?: unknown[] })[])
      return ctx.query.tree === 'false' ? departments : tree
    }
  },
  {
    method: 'POST',
    url: '/system/departments',
    handler: (ctx) => {
      const created: Department = {
        id: `DEPT-${seq(departments.length + 1, 3)}`,
        parentId: (ctx.body.parentId as string) || null,
        name: ctx.body.name as string,
        leaderId: (ctx.body.leaderId as string) || '',
        leaderName: (ctx.body.leaderName as string) || '',
        userCount: 0,
        sort: departments.length + 1,
        status: 'ACTIVE'
      }
      departments.push(created)
      return created
    }
  },
  {
    method: 'PUT',
    url: '/system/departments/:id',
    handler: (ctx) => {
      const d = departments.find((x) => x.id === ctx.params.id)
      if (!d) throw new Error('部门不存在')
      Object.assign(d, ctx.body)
      return d
    }
  },
  {
    method: 'DELETE',
    url: '/system/departments/:id',
    handler: (ctx) => {
      const idx = departments.findIndex((x) => x.id === ctx.params.id)
      if (idx === -1) throw new Error('部门不存在')
      if (departments.some((d) => d.parentId === ctx.params.id)) throw new Error('存在下级部门，无法删除')
      if (users.some((u) => u.deptId === ctx.params.id)) throw new Error('该部门下仍有用户，无法删除')
      departments.splice(idx, 1)
      return { id: ctx.params.id }
    }
  },

  // 字典
  { method: 'GET', url: '/system/dict-types', handler: (ctx) => queryList(dictTypes as unknown as Record<string, unknown>[], ctx.query, { searchFields: ['code', 'name'] } as never) },
  {
    method: 'GET',
    url: '/system/dict-items',
    handler: (ctx) =>
      queryList(dictItems as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['label', 'value'],
        filters: [{ field: 'dictTypeCode', query: ctx.query.dictTypeCode, type: 'equals' }],
        defaultSort: { field: 'sort', order: 'asc' }
      } as never)
  },
  {
    method: 'POST',
    url: '/system/dict-items',
    handler: (ctx) => {
      const created: DictItemModel = {
        id: `DI-${seq(dictItems.length + 1, 4)}`,
        dictTypeCode: ctx.body.dictTypeCode as string,
        label: ctx.body.label as string,
        value: ctx.body.value as string,
        color: (ctx.body.color as string) || '',
        sort: Number(ctx.body.sort) || dictItems.length + 1,
        status: 'ACTIVE',
        isDefault: false
      }
      dictItems.push(created)
      const dt = dictTypes.find((d) => d.code === created.dictTypeCode)
      if (dt) dt.itemCount = dictItems.filter((i) => i.dictTypeCode === dt.code).length
      return created
    }
  },
  {
    method: 'PUT',
    url: '/system/dict-items/:id',
    handler: (ctx) => {
      const d = dictItems.find((x) => x.id === ctx.params.id)
      if (!d) throw new Error('字典项不存在')
      Object.assign(d, ctx.body)
      return d
    }
  },
  {
    method: 'DELETE',
    url: '/system/dict-items/:id',
    handler: (ctx) => {
      const idx = dictItems.findIndex((x) => x.id === ctx.params.id)
      if (idx === -1) throw new Error('字典项不存在')
      dictItems.splice(idx, 1)
      return { id: ctx.params.id }
    }
  },

  // 日志
  {
    method: 'GET',
    url: '/system/operation-logs',
    handler: (ctx) =>
      queryList(operationLogs as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['operatorName', 'action', 'module', 'url'],
        filters: [
          { field: 'module', query: ctx.query.module, type: 'array' },
          { field: 'result', query: ctx.query.result, type: 'array' },
          { field: 'operatorId', query: ctx.query.operatorId, type: 'equals' },
          { field: 'createdAt', query: ctx.query.dateRange, type: 'dateRange' }
        ],
        defaultSort: { field: 'createdAt', order: 'desc' }
      } as never)
  },
  {
    method: 'GET',
    url: '/system/login-logs',
    handler: (ctx) =>
      queryList(loginLogs as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['username', 'ip', 'location'],
        filters: [
          { field: 'result', query: ctx.query.result, type: 'array' },
          { field: 'createdAt', query: ctx.query.dateRange, type: 'dateRange' }
        ],
        defaultSort: { field: 'createdAt', order: 'desc' }
      } as never)
  },

  // 消息通知
  {
    method: 'GET',
    url: '/notifications',
    handler: (ctx) =>
      queryList(notifications as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['title', 'content'],
        filters: [
          { field: 'type', query: ctx.query.type, type: 'array' },
          { field: 'level', query: ctx.query.level, type: 'array' },
          { field: 'read', query: ctx.query.read, type: 'equals' }
        ],
        defaultSort: { field: 'createdAt', order: 'desc' }
      } as never)
  },
  {
    method: 'POST',
    url: '/notifications/read',
    handler: (ctx) => {
      const ids = (ctx.body.ids as string[]) || []
      let updated = 0
      if (!ids.length) {
        notifications.forEach((n) => {
          if (!n.read) {
            n.read = true
            updated++
          }
        })
      } else {
        ids.forEach((id) => {
          const n = notifications.find((x) => x.id === id)
          if (n && !n.read) {
            n.read = true
            updated++
          }
        })
      }
      return { updated }
    }
  },
  {
    method: 'GET',
    url: '/notifications/unread-count',
    handler: () => ({ count: notifications.filter((n) => !n.read).length })
  },
  {
    method: 'GET',
    url: '/notifications/:id',
    handler: (ctx) => {
      const n = notifications.find((x) => x.id === ctx.params.id)
      if (!n) throw new Error('消息不存在')
      n.read = true
      return n as Notification
    }
  },

  // 系统设置
  {
    method: 'GET',
    url: '/system/settings',
    handler: () => ({
      systemName: '智能硬件多终端兼容管理系统与技术服务',
      shortName: '智能硬件兼容管理平台',
      copyright: '© 2026 星越智联科技（苏州）有限公司',
      logo: '',
      pageSize: 20,
      offlineAlarmMinutes: 30,
      otaFailRateThreshold: 5,
      slaWarningPercent: 20,
      defaultTheme: 'light',
      tableDensity: 'default',
      autoRefreshMonitor: true,
      monitorRefreshSeconds: 15
    })
  },
  {
    method: 'PUT',
    url: '/system/settings',
    handler: (ctx) => ctx.body
  },

  // 统计
  {
    method: 'GET',
    url: '/system/statistics/overview',
    handler: () => ({
      userTotal: users.length,
      userActive: users.filter((u) => u.status === 'ACTIVE').length,
      roleTotal: roles.length,
      deptTotal: departments.length,
      dictTotal: dictTypes.length,
      dictItemTotal: dictItems.length,
      loginToday: loginLogs.filter((l) => l.createdAt.startsWith(fmt(new Date()).slice(0, 10))).length,
      operationToday: operationLogs.filter((l) => l.createdAt.startsWith(fmt(new Date()).slice(0, 10))).length,
      byModule: Object.entries(countBy(operationLogs, (l) => l.module)).map(([module, value]) => ({ module, value }))
    })
  },
  {
    method: 'GET',
    url: '/system/options/users',
    handler: () => users.map((u) => ({ id: u.id, label: u.name, deptName: u.deptName, roleNames: u.roleNames }))
  },
  {
    method: 'GET',
    url: '/system/options/menus',
    handler: () => MENU_TREE_FOR_PERMISSION
  },
  {
    method: 'GET',
    url: '/system/options/permissions',
    handler: () => PERMISSION_GROUPS
  }
]

// 权限配置用的菜单树（与路由菜单保持一致的精简结构）
export const MENU_TREE_FOR_PERMISSION = [
  {
    id: 'M0100', label: '工作台', children: []
  },
  {
    id: 'M0200',
    label: '设备资产管理',
    children: [
      { id: 'M0201', label: '设备台账' },
      { id: 'M0202', label: '设备监控' },
      { id: 'M0203', label: '分组与标签' },
      { id: 'M0204', label: '远程配置' }
    ]
  },
  {
    id: 'M0300',
    label: '固件与 OTA',
    children: [
      { id: 'M0301', label: '固件版本库' },
      { id: 'M0302', label: 'OTA 任务' },
      { id: 'M0303', label: '升级记录' }
    ]
  },
  {
    id: 'M0400',
    label: '终端与兼容性',
    children: [
      { id: 'M0401', label: '终端类型' },
      { id: 'M0402', label: '终端机型库' },
      { id: 'M0403', label: '系统版本库' },
      { id: 'M0404', label: '兼容性矩阵' },
      { id: 'M0405', label: '兼容性记录' }
    ]
  },
  {
    id: 'M0500',
    label: '兼容性测试',
    children: [
      { id: 'M0501', label: '测试计划' },
      { id: 'M0502', label: '测试用例' },
      { id: 'M0503', label: '执行记录' },
      { id: 'M0504', label: '缺陷管理' },
      { id: 'M0505', label: '测试报告' }
    ]
  },
  {
    id: 'M0600',
    label: '技术服务',
    children: [
      { id: 'M0601', label: '工单管理' },
      { id: 'M0602', label: 'SLA 管理' },
      { id: 'M0603', label: '远程协助' },
      { id: 'M0604', label: '服务知识库' }
    ]
  },
  {
    id: 'M0700',
    label: '客户与合作方',
    children: [
      { id: 'M0701', label: '客户管理' },
      { id: 'M0702', label: '服务网点' },
      { id: 'M0703', label: '工程师管理' }
    ]
  },
  {
    id: 'M0800',
    label: '数据分析',
    children: [
      { id: 'M0801', label: '兼容性分析' },
      { id: 'M0802', label: '设备分析' },
      { id: 'M0803', label: 'OTA 分析' },
      { id: 'M0804', label: '工单分析' },
      { id: 'M0805', label: '缺陷分析' }
    ]
  },
  {
    id: 'M0900',
    label: '系统管理',
    children: [
      { id: 'M0901', label: '组织架构' },
      { id: 'M0902', label: '用户管理' },
      { id: 'M0903', label: '角色权限' },
      { id: 'M0904', label: '数据字典' },
      { id: 'M0905', label: '操作日志' },
      { id: 'M0906', label: '登录日志' },
      { id: 'M0907', label: '消息通知' },
      { id: 'M0908', label: '系统设置' }
    ]
  }
]

export const PERMISSION_GROUPS = [
  { group: '设备管理', perms: ['device:list:view', 'device:list:create', 'device:list:edit', 'device:list:delete', 'device:list:export', 'device:monitor:view', 'device:config:manage', 'device:action:execute'] },
  { group: '固件与 OTA', perms: ['firmware:version:view', 'firmware:version:manage', 'firmware:ota:view', 'firmware:ota:manage', 'firmware:rollback:manage'] },
  { group: '终端与兼容性', perms: ['compat:type:manage', 'compat:model:manage', 'compat:os:manage', 'compat:matrix:view', 'compat:record:manage', 'compat:record:approve', 'compat:matrix:export'] },
  { group: '测试管理', perms: ['test:plan:view', 'test:plan:manage', 'test:case:manage', 'test:execute:submit', 'test:defect:manage', 'test:report:view', 'test:report:generate'] },
  { group: '技术服务', perms: ['workorder:list:view', 'workorder:list:create', 'workorder:detail:handle', 'workorder:detail:assign', 'workorder:sla:view', 'workorder:remote:manage', 'knowledge:article:manage'] },
  { group: '客户与合作方', perms: ['customer:list:view', 'customer:list:manage', 'outlet:list:manage', 'engineer:list:manage'] },
  { group: '数据分析', perms: ['analysis:view', 'analysis:export'] },
  { group: '系统管理', perms: ['system:dept:manage', 'system:user:manage', 'system:role:manage', 'system:dict:manage', 'system:log:view', 'system:notice:manage', 'system:setting:manage'] }
]

export { customers, devices }

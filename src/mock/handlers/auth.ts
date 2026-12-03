// ============================================================
// 认证 Mock 处理器：登录 / 用户信息 / 退出
// ============================================================
import type { MockHandler } from '../types'
import { users, roles, DEMO_ACCOUNTS } from '../db'
import { fmt, randomIp } from '../random'

const TOKEN_PREFIX = 'mock-token-'

export const authHandlers: MockHandler[] = [
  {
    method: 'POST',
    url: '/auth/login',
    handler: (ctx) => {
      const username = (ctx.body.username as string) || ''
      const user = users.find((u) => u.username === username)
      if (!user) {
        throw new Error('账号或密码错误')
      }
      if (user.status !== 'ACTIVE') {
        throw new Error(user.status === 'LOCKED' ? '账号已被锁定，请联系管理员' : '账号已停用，请联系管理员')
      }
      user.lastLoginAt = fmt(new Date())
      user.lastLoginIp = randomIp()
      const token = `${TOKEN_PREFIX}${user.id}-${Date.now()}`
      return {
        token,
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          avatar: user.avatar,
          phone: user.phone,
          email: user.email,
          deptId: user.deptId,
          deptName: user.deptName,
          roleIds: user.roleIds,
          roleNames: user.roleNames,
          roleCodes: user.roleCodes,
          dataScope: user.dataScope,
          status: user.status,
          lastLoginAt: user.lastLoginAt
        }
      }
    }
  },
  {
    method: 'GET',
    url: '/auth/profile',
    handler: (ctx) => {
      const token = (ctx.query.token as string) || ''
      const match = token.match(/mock-token-(USR-\d+)-/)
      const userId = match ? match[1] : 'USR-0001'
      const user = users.find((u) => u.id === userId) || users[0]
      const userRoles = roles.filter((r) => user.roleIds.includes(r.id))
      const permissionCodes = Array.from(new Set(userRoles.flatMap((r) => r.permissionCodes)))
      const menuIds = Array.from(new Set(userRoles.flatMap((r) => r.menuIds)))
      return {
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          avatar: user.avatar,
          phone: user.phone,
          email: user.email,
          deptId: user.deptId,
          deptName: user.deptName,
          roleIds: user.roleIds,
          roleNames: user.roleNames,
          roleCodes: user.roleCodes,
          dataScope: user.dataScope,
          status: user.status,
          lastLoginAt: user.lastLoginAt,
          createdAt: user.createdAt
        },
        roles: userRoles.map((r) => ({ id: r.id, code: r.code, name: r.name, dataScope: r.dataScope })),
        permissionCodes,
        menuIds,
        isSuperAdmin: userRoles.some((r) => r.code === 'SUPER_ADMIN')
      }
    }
  },
  {
    method: 'POST',
    url: '/auth/logout',
    handler: () => ({ success: true })
  },
  {
    method: 'GET',
    url: '/auth/demo-accounts',
    handler: () => {
      return DEMO_ACCOUNTS.map((a) => {
        const user = users.find((u) => u.username === a.username)
        const role = roles.find((r) => r.code === a.roleCode)
        return {
          username: a.username,
          label: a.label,
          roleCode: a.roleCode,
          roleName: role?.name || a.label,
          desc: a.desc,
          name: user?.name || '',
          deptName: user?.deptName || ''
        }
      })
    }
  },
  {
    method: 'PUT',
    url: '/auth/profile',
    handler: (ctx) => {
      const token = (ctx.body.token as string) || ''
      const match = token.match(/mock-token-(USR-\d+)-/)
      const userId = match ? match[1] : 'USR-0001'
      const user = users.find((u) => u.id === userId)
      if (!user) throw new Error('用户不存在')
      const editable = ['name', 'phone', 'email', 'avatar'] as const
      editable.forEach((k) => {
        if (ctx.body[k] !== undefined) (user as unknown as Record<string, unknown>)[k] = ctx.body[k]
      })
      return user
    }
  },
  {
    method: 'PUT',
    url: '/auth/password',
    handler: (ctx) => {
      const oldPwd = ctx.body.oldPassword as string
      const newPwd = ctx.body.newPassword as string
      if (!oldPwd) throw new Error('请输入原密码')
      if (!newPwd || newPwd.length < 8) throw new Error('新密码长度不得少于 8 位')
      if (oldPwd === newPwd) throw new Error('新密码不能与原密码相同')
      return { success: true }
    }
  }
]

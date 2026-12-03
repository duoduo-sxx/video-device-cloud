// ============================================================
// 技术服务 Mock 处理器：工单 / SLA / 远程协助 / 知识库
// ============================================================
import type { MockHandler } from '../types'
import { queryList, countBy, percent, avgBy } from '../helper'
import {
  workorders, workorderLogs, slaPolicies, remoteSessions, knowledgeArticles,
  devices, customers, users, userNameById, ACTIVE_USERS, engineers
} from '../db'
import { pick, randInt, randFloat, chineseName, fmt, seq, chance } from '../random'
import type { Workorder } from '@/types/models'

const KEEP_STATUS = ['PENDING', 'ACCEPTED', 'PROCESSING', 'WAIT_CONFIRM', 'CLOSED', 'SUSPENDED']

export const serviceHandlers: MockHandler[] = [
  // ---------------- 工单 ----------------
  {
    method: 'GET',
    url: '/workorders',
    handler: (ctx) =>
      queryList(workorders as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['id', 'title', 'customerName', 'deviceSn', 'deviceModel', 'assigneeName', 'contactName'],
        filters: [
          { field: 'status', query: ctx.query.status, type: 'array' },
          { field: 'category', query: ctx.query.category, type: 'array' },
          { field: 'priority', query: ctx.query.priority, type: 'array' },
          { field: 'source', query: ctx.query.source, type: 'array' },
          { field: 'slaState', query: ctx.query.slaState, type: 'array' },
          { field: 'customerId', query: ctx.query.customerId, type: 'array' },
          { field: 'deviceModel', query: ctx.query.deviceModel, type: 'array' },
          { field: 'assigneeId', query: ctx.query.assigneeId, type: 'equals' },
          { field: 'creatorId', query: ctx.query.creatorId, type: 'equals' },
          { field: 'createdAt', query: ctx.query.createdRange, type: 'dateRange' }
        ],
        defaultSort: { field: 'createdAt', order: 'desc' }
      } as never)
  },
  {
    method: 'GET',
    url: '/workorders/:id',
    handler: (ctx) => {
      const wo = workorders.find((w) => w.id === ctx.params.id)
      if (!wo) throw new Error('工单不存在')
      const device = devices.find((d) => d.id === wo.deviceId)
      const customer = customers.find((c) => c.id === wo.customerId)
      return {
        ...wo,
        device,
        customer,
        relatedKnowledge: knowledgeArticles.filter((k) => wo.relatedKnowledgeIds.includes(k.id)),
        timeline: [...wo.logs].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      }
    }
  },
  {
    method: 'POST',
    url: '/workorders',
    handler: (ctx) => {
      const device = devices.find((d) => d.id === ctx.body.deviceId)
      const customer = customers.find((c) => c.id === ctx.body.customerId)
      const priority = (ctx.body.priority as string) || 'MEDIUM'
      const now = new Date()
      const sla = slaPolicies.find((s) => s.customerLevel === customer?.level && s.priority === priority) || slaPolicies[0]
      const id = `WO-${fmt(now).slice(0, 10).replace(/-/g, '')}-${seq(randInt(1000, 9999))}`
      const creator = userNameById(pick(ACTIVE_USERS).id)
      const logs = [
        {
          id: `WL-${id}-01`,
          workorderId: id,
          type: 'SYSTEM',
          operatorName: '系统',
          content: `工单创建成功，已按 ${priority} 优先级匹配 SLA 策略「${sla.name}」`,
          fromStatus: null,
          toStatus: 'PENDING',
          attachments: [],
          createdAt: fmt(now)
        }
      ]
      const created: Workorder = {
        id,
        title: ctx.body.title as string,
        source: (ctx.body.source as string) || 'CUSTOMER',
        category: (ctx.body.category as string) || 'FAULT',
        priority,
        status: 'PENDING',
        customerId: (ctx.body.customerId as string) || '',
        customerName: customer?.name || '',
        contactName: (ctx.body.contactName as string) || customer?.contactName || '',
        contactPhone: (ctx.body.contactPhone as string) || customer?.contactPhone || '',
        deviceId: (ctx.body.deviceId as string) || '',
        deviceSn: device?.sn || '',
        deviceModel: device?.model || '',
        description: (ctx.body.description as string) || '',
        attachments: (ctx.body.attachments as Workorder['attachments']) || [],
        assigneeId: (ctx.body.assigneeId as string) || '',
        assigneeName: (ctx.body.assigneeName as string) || '',
        creatorId: creator,
        creatorName: creator,
        slaPolicyId: sla.id,
        slaPolicyName: sla.name,
        responseDeadline: fmt(new Date(now.getTime() + sla.responseMinutes * 60000)),
        resolveDeadline: fmt(new Date(now.getTime() + sla.resolveMinutes * 60000)),
        firstResponseAt: null,
        resolvedAt: null,
        closedAt: null,
        slaState: 'NORMAL',
        overdueMinutes: -sla.resolveMinutes,
        satisfaction: null,
        logs,
        relatedKnowledgeIds: [],
        relatedDefectIds: [],
        createdAt: fmt(now)
      }
      workorders.unshift(created)
      workorderLogs.push(...logs)
      return created
    }
  },
  {
    method: 'PUT',
    url: '/workorders/:id',
    handler: (ctx) => {
      const wo = workorders.find((w) => w.id === ctx.params.id)
      if (!wo) throw new Error('工单不存在')
      Object.assign(wo, ctx.body)
      return wo
    }
  },
  {
    method: 'POST',
    url: '/workorders/:id/actions',
    handler: (ctx) => {
      const wo = workorders.find((w) => w.id === ctx.params.id)
      if (!wo) throw new Error('工单不存在')
      const action = ctx.body.action as string
      const now = fmt(new Date())
      const operator = (ctx.body.operator as string) || userNameById(pick(ACTIVE_USERS).id)
      const pushLog = (type: string, content: string, fromStatus: string | null, toStatus: string | null) => {
        wo.logs.push({
          id: `WL-${wo.id}-${seq(wo.logs.length + 1, 2)}`,
          workorderId: wo.id,
          type,
          operatorName: operator,
          content,
          fromStatus,
          toStatus,
          attachments: [],
          createdAt: now
        })
      }

      const transitions: Record<string, { from: string[]; to: string; label: string; type: string }> = {
        accept: { from: ['PENDING'], to: 'ACCEPTED', label: '受理工单', type: 'STATUS_CHANGE' },
        start: { from: ['ACCEPTED'], to: 'PROCESSING', label: '开始处理', type: 'STATUS_CHANGE' },
        confirm: { from: ['PROCESSING'], to: 'WAIT_CONFIRM', label: '提交客户确认', type: 'STATUS_CHANGE' },
        close: { from: ['WAIT_CONFIRM', 'PROCESSING', 'ACCEPTED'], to: 'CLOSED', label: '关闭工单', type: 'STATUS_CHANGE' },
        suspend: { from: ['PENDING', 'ACCEPTED', 'PROCESSING'], to: 'SUSPENDED', label: '挂起工单', type: 'STATUS_CHANGE' },
        resume: { from: ['SUSPENDED'], to: 'PROCESSING', label: '恢复处理', type: 'STATUS_CHANGE' }
      }

      if (transitions[action]) {
        const t = transitions[action]
        if (!t.from.includes(wo.status)) {
          throw new Error(`当前状态不允许执行「${t.label}」操作`)
        }
        const from = wo.status
        wo.status = t.to
        if (action === 'accept' || action === 'start') {
          if (!wo.firstResponseAt) wo.firstResponseAt = now
        }
        if (action === 'confirm' || action === 'close') {
          if (!wo.resolvedAt) wo.resolvedAt = now
        }
        if (action === 'close') {
          wo.closedAt = now
          wo.slaState = new Date(now).getTime() > new Date(wo.resolveDeadline).getTime() ? 'OVERDUE' : 'NORMAL'
          wo.satisfaction = Number(randFloat(3.5, 5, 1))
        }
        pushLog(t.type, `${t.label}：${from} → ${t.to}`, from, t.to)
      } else if (action === 'assign') {
        const assignee = ctx.body.assigneeName as string
        const from = wo.status
        wo.assigneeId = (ctx.body.assigneeId as string) || wo.assigneeId
        wo.assigneeName = assignee
        if (wo.status === 'PENDING') wo.status = 'ACCEPTED'
        pushLog('ASSIGN', `指派给 ${assignee}`, from, wo.status)
      } else if (action === 'reply') {
        pushLog('REPLY', ctx.body.content as string, null, null)
        if (!wo.firstResponseAt) {
          wo.firstResponseAt = now
          if (wo.status === 'PENDING' || wo.status === 'ACCEPTED') wo.status = 'PROCESSING'
        }
      } else if (action === 'note') {
        pushLog('INTERNAL_NOTE', ctx.body.content as string, null, null)
      } else {
        throw new Error(`不支持的操作：${action}`)
      }

      // 重算 SLA 剩余
      if (!wo.closedAt && wo.status !== 'CLOSED') {
        const remain = new Date(wo.resolveDeadline).getTime() - Date.now()
        const total = new Date(wo.resolveDeadline).getTime() - new Date(wo.createdAt).getTime()
        wo.overdueMinutes = -Math.round(remain / 60000)
        if (remain < 0) wo.slaState = 'OVERDUE'
        else if (remain / total < 0.2) wo.slaState = 'WARNING'
        else wo.slaState = 'NORMAL'
      }
      return wo
    }
  },
  {
    method: 'POST',
    url: '/workorders/batch-assign',
    handler: (ctx) => {
      const ids = (ctx.body.ids as string[]) || []
      const assigneeName = ctx.body.assigneeName as string
      let updated = 0
      ids.forEach((id) => {
        const wo = workorders.find((w) => w.id === id)
        if (wo) {
          wo.assigneeId = (ctx.body.assigneeId as string) || wo.assigneeId
          wo.assigneeName = assigneeName
          if (wo.status === 'PENDING') wo.status = 'ACCEPTED'
          updated++
        }
      })
      return { updated }
    }
  },
  {
    method: 'POST',
    url: '/workorders/batch-close',
    handler: (ctx) => {
      const ids = (ctx.body.ids as string[]) || []
      let updated = 0
      ids.forEach((id) => {
        const wo = workorders.find((w) => w.id === id)
        if (wo && wo.status !== 'CLOSED') {
          wo.status = 'CLOSED'
          wo.closedAt = fmt(new Date())
          wo.resolvedAt = wo.resolvedAt || wo.closedAt
          updated++
        }
      })
      return { updated }
    }
  },

  // 工单统计
  {
    method: 'GET',
    url: '/workorder/statistics/overview',
    handler: (ctx) => {
      const scope = ctx.query.productLineCode ? workorders : workorders
      const byStatus = countBy(scope, (w) => w.status)
      const closed = scope.filter((w) => w.status === 'CLOSED')
      const overdue = scope.filter((w) => w.slaState === 'OVERDUE')
      const warning = scope.filter((w) => w.slaState === 'WARNING')
      return {
        total: scope.length,
        pending: byStatus.PENDING || 0,
        processing: (byStatus.PROCESSING || 0) + (byStatus.ACCEPTED || 0),
        waitConfirm: byStatus.WAIT_CONFIRM || 0,
        closed: byStatus.CLOSED || 0,
        suspended: byStatus.SUSPENDED || 0,
        overdue: overdue.length,
        warning: warning.length,
        slaRate: percent(scope.length - overdue.length, scope.length),
        avgResponseMinutes: avgBy(scope.filter((w) => w.firstResponseAt), (w) => (new Date(w.firstResponseAt!).getTime() - new Date(w.createdAt).getTime()) / 60000, 0),
        avgResolveMinutes: avgBy(closed.filter((w) => w.resolvedAt), (w) => (new Date(w.resolvedAt!).getTime() - new Date(w.createdAt).getTime()) / 60000, 0),
        avgSatisfaction: avgBy(closed.filter((w) => w.satisfaction), (w) => w.satisfaction || 0, 2),
        byCategory: Object.entries(countBy(scope, (w) => w.category)).map(([category, value]) => ({ category, value })),
        byPriority: Object.entries(countBy(scope, (w) => w.priority)).map(([priority, value]) => ({ priority, value }))
      }
    }
  },
  {
    method: 'GET',
    url: '/workorder/statistics/trend',
    handler: (ctx) => {
      const months = Number(ctx.query.months || 12)
      const now = new Date()
      const result: { month: string; total: number; closed: number; overdue: number; avgResolve: number }[] = []
      for (let i = months - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        const list = workorders.filter((w) => w.createdAt.startsWith(key))
        result.push({
          month: key.slice(5),
          total: list.length,
          closed: list.filter((w) => w.status === 'CLOSED').length,
          overdue: list.filter((w) => w.slaState === 'OVERDUE').length,
          avgResolve: avgBy(list.filter((w) => w.resolvedAt), (w) => (new Date(w.resolvedAt!).getTime() - new Date(w.createdAt).getTime()) / 60000, 0)
        })
      }
      return result
    }
  },
  {
    method: 'GET',
    url: '/workorder/statistics/overdue-top',
    handler: () => {
      return workorders
        .filter((w) => w.slaState === 'OVERDUE')
        .sort((a, b) => b.overdueMinutes - a.overdueMinutes)
        .slice(0, 10)
        .map((w) => ({ id: w.id, title: w.title, customerName: w.customerName, assigneeName: w.assigneeName, overdueMinutes: w.overdueMinutes, priority: w.priority }))
    }
  },
  {
    method: 'GET',
    url: '/workorder/statistics/engineer-ranking',
    handler: () => {
      const closed = workorders.filter((w) => w.status === 'CLOSED' && w.assigneeName)
      const byUser = countBy(closed, (w) => w.assigneeName)
      return Object.entries(byUser)
        .map(([name, value]) => {
          const list = closed.filter((w) => w.assigneeName === name)
          return {
            name,
            total: value,
            slaRate: percent(list.filter((w) => w.slaState !== 'OVERDUE').length, value),
            avgScore: avgBy(list.filter((w) => w.satisfaction), (w) => w.satisfaction || 0, 2)
          }
        })
        .sort((a, b) => b.total - a.total)
        .slice(0, 10)
    }
  },

  // ---------------- SLA ----------------
  { method: 'GET', url: '/sla-policies', handler: () => slaPolicies },
  {
    method: 'PUT',
    url: '/sla-policies/:id',
    handler: (ctx) => {
      const s = slaPolicies.find((x) => x.id === ctx.params.id)
      if (!s) throw new Error('SLA 策略不存在')
      Object.assign(s, ctx.body)
      return s
    }
  },
  {
    method: 'POST',
    url: '/sla-policies',
    handler: (ctx) => {
      const created = {
        id: `SLA-${seq(slaPolicies.length + 1, 3)}`,
        name: ctx.body.name as string,
        customerLevel: ctx.body.customerLevel as string,
        priority: ctx.body.priority as string,
        responseMinutes: Number(ctx.body.responseMinutes) || 60,
        resolveMinutes: Number(ctx.body.resolveMinutes) || 1440,
        businessHoursOnly: Boolean(ctx.body.businessHoursOnly),
        enabled: true
      }
      slaPolicies.push(created)
      return created
    }
  },

  // ---------------- 远程协助 ----------------
  {
    method: 'GET',
    url: '/remote-sessions',
    handler: (ctx) =>
      queryList(remoteSessions as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['id', 'customerName', 'deviceSn', 'engineerName'],
        filters: [
          { field: 'status', query: ctx.query.status, type: 'array' },
          { field: 'startAt', query: ctx.query.dateRange, type: 'dateRange' }
        ],
        defaultSort: { field: 'startAt', order: 'desc' }
      } as never)
  },
  {
    method: 'POST',
    url: '/remote-sessions',
    handler: (ctx) => {
      const device = devices.find((d) => d.id === ctx.body.deviceId)
      const engine = engineers[randInt(0, engineers.length - 1)]
      const now = new Date()
      const created = {
        id: `RS-${fmt(now).slice(0, 10).replace(/-/g, '')}${seq(remoteSessions.length + 1, 3)}`,
        customerId: device?.customerId || '',
        customerName: device?.customerName || '',
        deviceId: device?.id || '',
        deviceSn: device?.sn || '',
        workorderId: (ctx.body.workorderId as string) || null,
        engineerId: engine.id,
        engineerName: engine.name,
        startAt: fmt(now),
        endAt: null,
        durationMinutes: 0,
        status: 'REQUESTING' as const,
        recordUrl: '',
        commands: []
      }
      remoteSessions.unshift(created)
      return created
    }
  },
  {
    method: 'POST',
    url: '/remote-sessions/:id/actions',
    handler: (ctx) => {
      const s = remoteSessions.find((x) => x.id === ctx.params.id)
      if (!s) throw new Error('远程会话不存在')
      const action = ctx.body.action as string
      if (action === 'connect') s.status = 'CONNECTING'
      if (action === 'start') {
        s.status = 'ONGOING'
        s.commands.push({ command: 'session.start', at: fmt(new Date()), result: 'SUCCESS' })
      }
      if (action === 'command') {
        s.commands.push({
          command: ctx.body.command as string,
          at: fmt(new Date()),
          result: chance(0.9) ? 'SUCCESS' : 'FAILED'
        })
      }
      if (action === 'end') {
        s.status = 'ENDED'
        s.endAt = fmt(new Date())
        s.durationMinutes = Math.max(1, Math.round((Date.now() - new Date(s.startAt).getTime()) / 60000))
        s.recordUrl = `#/record/${s.id}`
      }
      return s
    }
  },

  // ---------------- 知识库 ----------------
  {
    method: 'GET',
    url: '/knowledge',
    handler: (ctx) =>
      queryList(knowledgeArticles as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['id', 'title', 'summary', 'tags'],
        filters: [
          { field: 'category', query: ctx.query.category, type: 'array' },
          { field: 'status', query: ctx.query.status, type: 'array' },
          { field: 'author', query: ctx.query.author, type: 'equals' }
        ],
        defaultSort: { field: 'updatedAt', order: 'desc' }
      } as never)
  },
  {
    method: 'GET',
    url: '/knowledge/:id',
    handler: (ctx) => {
      const k = knowledgeArticles.find((x) => x.id === ctx.params.id)
      if (!k) throw new Error('文章不存在')
      k.views += 1
      const related = knowledgeArticles
        .filter((x) => x.id !== k.id && (x.category === k.category || x.tags.some((t) => k.tags.includes(t))))
        .slice(0, 5)
      return { ...k, related }
    }
  },
  {
    method: 'POST',
    url: '/knowledge',
    handler: (ctx) => {
      const now = fmt(new Date())
      const created = {
        id: `KB-${seq(knowledgeArticles.length + 1, 4)}`,
        title: ctx.body.title as string,
        category: (ctx.body.category as string) || '常见问题',
        tags: (ctx.body.tags as string[]) || [],
        summary: (ctx.body.summary as string) || '',
        content: (ctx.body.content as string) || '',
        author: (ctx.body.author as string) || `技术支持部-${chineseName()}`,
        views: 0,
        likes: 0,
        collected: 0,
        status: (ctx.body.status as string) || 'DRAFT',
        relatedDeviceModels: (ctx.body.relatedDeviceModels as string[]) || [],
        relatedWorkorderIds: [],
        publishedAt: now,
        updatedAt: now
      }
      knowledgeArticles.unshift(created)
      return created
    }
  },
  {
    method: 'PUT',
    url: '/knowledge/:id',
    handler: (ctx) => {
      const k = knowledgeArticles.find((x) => x.id === ctx.params.id)
      if (!k) throw new Error('文章不存在')
      Object.assign(k, ctx.body, { updatedAt: fmt(new Date()) })
      return k
    }
  },
  {
    method: 'POST',
    url: '/knowledge/:id/like',
    handler: (ctx) => {
      const k = knowledgeArticles.find((x) => x.id === ctx.params.id)
      if (!k) throw new Error('文章不存在')
      k.likes += 1
      return { likes: k.likes }
    }
  },
  {
    method: 'DELETE',
    url: '/knowledge/:id',
    handler: (ctx) => {
      const idx = knowledgeArticles.findIndex((x) => x.id === ctx.params.id)
      if (idx === -1) throw new Error('文章不存在')
      knowledgeArticles.splice(idx, 1)
      return { id: ctx.params.id }
    }
  },
  {
    method: 'GET',
    url: '/knowledge/statistics/categories',
    handler: () =>
      Object.entries(countBy(knowledgeArticles, (k) => k.category)).map(([category, value]) => ({ category, value })),
  },
  {
    method: 'GET',
    url: '/knowledge/statistics/hot',
    handler: () => [...knowledgeArticles].sort((a, b) => b.views - a.views).slice(0, 8).map((k) => ({ id: k.id, title: k.title, views: k.views, likes: k.likes }))
  },

  // 处理人可选项
  {
    method: 'GET',
    url: '/workorder/options/assignees',
    handler: () => users.filter((u) => ['SUPPORT_ENGINEER', 'SERVICE_DESK', 'FIELD_ENGINEER'].some((c) => u.roleCodes.includes(c))).map((u) => ({ id: u.id, name: u.name, deptName: u.deptName }))
  },
  {
    method: 'GET',
    url: '/workorder/options/status-flow',
    handler: () => KEEP_STATUS
  }
]

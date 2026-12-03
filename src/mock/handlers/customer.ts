// ============================================================
// 客户与合作方 Mock 处理器
// ============================================================
import { createCrud } from './utils'
import type { MockHandler } from '../types'
import { queryList, countBy, percent, avgBy } from '../helper'
import { customers, outlets, engineers, devices, workorders, knowledgeArticles, users, ACTIVE_USERS, userNameById } from '../db'
import { pick, randInt, randFloat, fmt, seq, phoneNumber, chineseName } from '../random'
import type { Customer, Engineer, ServiceOutlet } from '@/types/models'

const customerCrud = createCrud<Customer>({
  list: customers,
  path: '/customers',
  idPrefix: 'CUS',
  searchFields: ['id', 'name', 'industry', 'contactName', 'contractNo'],
  filters: [
    { field: 'level', query: 'level', type: 'array' },
    { field: 'industry', query: 'industry', type: 'array' },
    { field: 'region', query: 'region', type: 'array' }
  ],
  defaultSort: { field: 'deviceCount', order: 'desc' },
  onCreate: (body) => ({
    ...(body as unknown as Customer),
    id: `CUS-${seq(randInt(100, 999))}`,
    deviceCount: 0,
    managerName: userNameById(pick(ACTIVE_USERS).id),
    createdAt: fmt(new Date())
  })
})

const engineerCrud = createCrud<Engineer>({
  list: engineers,
  path: '/engineers',
  idPrefix: 'ENG',
  searchFields: ['name', 'employeeNo', 'outletName'],
  filters: [
    { field: 'level', query: 'level', type: 'array' },
    { field: 'outletId', query: 'outletId', type: 'array' },
    { field: 'status', query: 'status', type: 'array' }
  ],
  defaultSort: { field: 'totalOrders', order: 'desc' },
  onCreate: (body) => ({
    ...(body as unknown as Engineer),
    id: `ENG-${seq(randInt(100, 999), 3)}`,
    employeeNo: `XY${randInt(3000, 9999)}`,
    currentOrders: 0,
    totalOrders: 0,
    avgScore: 0,
    slaRate: 0
  })
})

export const customerHandlers: MockHandler[] = [
  ...customerCrud,
  ...engineerCrud,

  {
    method: 'GET',
    url: '/customers/:id/detail',
    handler: (ctx) => {
      const c = customers.find((x) => x.id === ctx.params.id)
      if (!c) throw new Error('客户不存在')
      const custDevices = devices.filter((d) => d.customerId === c.id)
      const custOrders = workorders.filter((w) => w.customerId === c.id)
      const months = Array.from({ length: 12 }, (_, i) => {
        const d = new Date(new Date().getFullYear(), new Date().getMonth() - (11 - i), 1)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        return { month: key.slice(5), orders: custOrders.filter((w) => w.createdAt.startsWith(key)).length }
      })
      return {
        customer: c,
        devices: custDevices,
        workorders: custOrders.slice(0, 20),
        deviceStats: {
          total: custDevices.length,
          online: custDevices.filter((d) => d.online).length,
          alarm: custDevices.filter((d) => d.status === 'ALARM').length
        },
        orderStats: {
          total: custOrders.length,
          closed: custOrders.filter((w) => w.status === 'CLOSED').length,
          overdue: custOrders.filter((w) => w.slaState === 'OVERDUE').length
        },
        trend: months
      }
    }
  },
  {
    method: 'GET',
    url: '/customers/statistics/overview',
    handler: () => {
      const byLevel = countBy(customers, (c) => c.level)
      const byIndustry = countBy(customers, (c) => c.industry)
      return {
        total: customers.length,
        deviceTotal: devices.length,
        byLevel: Object.entries(byLevel).map(([level, value]) => ({ level, value })),
        byIndustry: Object.entries(byIndustry).map(([industry, value]) => ({ industry, value })),
        expiringSoon: customers.filter((c) => {
          const end = new Date(c.serviceEndAt).getTime()
          const diff = end - Date.now()
          return diff > 0 && diff < 90 * 86400000
        }).length
      }
    }
  },
  {
    method: 'GET',
    url: '/customers/options/all',
    handler: () => customers.map((c) => ({ id: c.id, label: c.name, level: c.level, region: c.region, deviceCount: c.deviceCount })),
  },

  // 服务网点
  {
    method: 'GET',
    url: '/outlets',
    handler: (ctx) =>
      queryList(outlets as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['name', 'region', 'managerName'],
        filters: [{ field: 'region', query: ctx.query.region, type: 'array' }],
        defaultSort: { field: 'monthOrders', order: 'desc' }
      } as never)
  },
  {
    method: 'POST',
    url: '/outlets',
    handler: (ctx) => {
      const created: ServiceOutlet = {
        id: `OUT-${seq(outlets.length + 1, 3)}`,
        name: ctx.body.name as string,
        region: ctx.body.region as string,
        address: (ctx.body.address as string) || '',
        managerName: (ctx.body.managerName as string) || chineseName(),
        managerPhone: (ctx.body.managerPhone as string) || phoneNumber(),
        engineerCount: Number(ctx.body.engineerCount) || 0,
        monthOrders: 0,
        avgResponseMinutes: 0,
        avgScore: 0
      }
      outlets.push(created)
      return created
    }
  },
  {
    method: 'GET',
    url: '/outlets/statistics',
    handler: () => {
      const byRegion = countBy(outlets, (o) => o.region)
      return {
        total: outlets.length,
        engineerTotal: engineers.length,
        byRegion: Object.entries(byRegion).map(([region, value]) => ({ region, value })).sort((a, b) => b.value - a.value),
        avgScore: avgBy(outlets, (o) => o.avgScore, 2),
        avgResponse: avgBy(outlets, (o) => o.avgResponseMinutes, 0),
        top: [...outlets].sort((a, b) => b.monthOrders - a.monthOrders).slice(0, 10)
      }
    }
  },

  // 工程师详情
  {
    method: 'GET',
    url: '/engineers/:id/detail',
    handler: (ctx) => {
      const e = engineers.find((x) => x.id === ctx.params.id)
      if (!e) throw new Error('工程师不存在')
      const orders = workorders.filter((w) => w.assigneeName === e.name)
      const months = Array.from({ length: 12 }, (_, i) => {
        const d = new Date(new Date().getFullYear(), new Date().getMonth() - (11 - i), 1)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        return { month: key.slice(5), orders: orders.filter((w) => w.createdAt.startsWith(key)).length }
      })
      return {
        engineer: e,
        workorders: orders.slice(0, 20),
        trend: months,
        stats: {
          total: orders.length,
          closed: orders.filter((w) => w.status === 'CLOSED').length,
          overdue: orders.filter((w) => w.slaState === 'OVERDUE').length,
          avgScore: avgBy(orders.filter((w) => w.satisfaction), (w) => w.satisfaction || 0, 2),
          slaRate: percent(orders.filter((w) => w.slaState !== 'OVERDUE').length, orders.length)
        },
        knowledge: knowledgeArticles.filter((k) => k.author.includes(e.name)).slice(0, 5)
      }
    }
  },
  {
    method: 'GET',
    url: '/engineers/statistics/ranking',
    handler: () =>
      [...engineers]
        .sort((a, b) => b.totalOrders - a.totalOrders)
        .slice(0, 15)
        .map((e) => ({ id: e.id, name: e.name, outletName: e.outletName, totalOrders: e.totalOrders, slaRate: e.slaRate, avgScore: e.avgScore, level: e.level })),
  },
  {
    method: 'GET',
    url: '/engineers/team-distribution',
    handler: () => {
      const byLevel = countBy(engineers, (e) => e.level)
      return Object.entries(byLevel).map(([level, value]) => ({ level, value }))
    }
  },
  {
    method: 'GET',
    url: '/engineers/options/all',
    handler: () => engineers.map((e) => ({ id: e.id, label: `${e.name}（${e.outletName}）`, level: e.level }))
  }
]

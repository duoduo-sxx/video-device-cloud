// ============================================================
// 设备资产 Mock 处理器
// ============================================================
import { createCrud } from './utils'
import type { MockHandler } from '../types'
import { queryList, countBy, percent, sumBy } from '../helper'
import {
  devices, deviceGroups, deviceTags, configTemplates, configTasks,
  firmwares, terminalModels, customers, userNameById, ACTIVE_USERS
} from '../db'
import { pick, randInt, randFloat, randomMac, randomIp, fmt, seq } from '../random'
import type { Device, ConfigTask, ConfigTemplate as ConfigT } from '@/types/models'

const deviceCrud = createCrud<Device>({
  list: devices,
  path: '/devices',
  idPrefix: 'DEV',
  searchFields: ['sn', 'name', 'model', 'customerName', 'groupName'],
  filters: [
    { field: 'productLineCode', query: 'productLineCode', type: 'array' },
    { field: 'model', query: 'model', type: 'array' },
    { field: 'status', query: 'status', type: 'array' },
    { field: 'firmwareVersion', query: 'firmwareVersion', type: 'array' },
    { field: 'customerId', query: 'customerId', type: 'array' },
    { field: 'region', query: 'region', type: 'array' },
    { field: 'connectType', query: 'connectType', type: 'array' },
    { field: 'groupId', query: 'groupId', type: 'equals' },
    { field: 'activatedAt', query: 'activatedRange', type: 'dateRange' }
  ],
  defaultSort: { field: 'updatedAt', order: 'desc' },
  onCreate: (body) => {
    const now = new Date()
    const customer = customers.find((c) => c.id === body.customerId)
    return {
      ...(body as unknown as Device),
      id: `DEV-${seq(randInt(1000, 9999), 4)}`,
      mac: randomMac(),
      ip: randomIp(),
      online: false,
      status: 'PENDING_ACTIVATE',
      lastHeartbeat: fmt(now),
      customerName: customer?.name || '',
      region: customer?.region || '',
      groupName: deviceGroups.find((g) => g.id === body.groupId)?.name || '未分组',
      bindTerminals: [],
      cpuUsage: 0,
      memUsage: 0,
      uptimeHours: 0,
      createdAt: fmt(now),
      updatedAt: fmt(now)
    }
  },
  onUpdate: (target, body) => {
    Object.assign(target, body)
    target.updatedAt = fmt(new Date())
    if (body.customerId) {
      target.customerName = customers.find((c) => c.id === body.customerId)?.name || target.customerName
    }
    if (body.groupId !== undefined) {
      target.groupName = deviceGroups.find((g) => g.id === body.groupId)?.name || '未分组'
    }
  }
})

export const deviceHandlers: MockHandler[] = [
  ...deviceCrud,

  // 分组列表
  {
    method: 'GET',
    url: '/device-groups',
    handler: (ctx) => {
      if (ctx.query.productLineCode) {
        return deviceGroups.filter((g) => g.productLineCode === ctx.query.productLineCode)
      }
      return deviceGroups
    }
  },
  {
    method: 'POST',
    url: '/device-groups',
    handler: (ctx) => {
      const created = {
        id: `GRP-${seq(randInt(100, 999), 4)}`,
        parentId: (ctx.body.parentId as string) || null,
        name: ctx.body.name as string,
        productLineCode: (ctx.body.productLineCode as string) || 'GW',
        deviceCount: 0,
        sort: deviceGroups.length + 1
      }
      deviceGroups.push(created)
      return created
    }
  },
  {
    method: 'PUT',
    url: '/device-groups/:id',
    handler: (ctx) => {
      const g = deviceGroups.find((x) => x.id === ctx.params.id)
      if (!g) throw new Error('分组不存在')
      Object.assign(g, ctx.body)
      return g
    }
  },
  {
    method: 'DELETE',
    url: '/device-groups/:id',
    handler: (ctx) => {
      const idx = deviceGroups.findIndex((x) => x.id === ctx.params.id)
      if (idx === -1) throw new Error('分组不存在')
      if (deviceGroups[idx].deviceCount > 0) throw new Error('该分组下仍有设备，无法删除')
      deviceGroups.splice(idx, 1)
      return { id: ctx.params.id }
    }
  },

  // 标签
  { method: 'GET', url: '/device-tags', handler: () => deviceTags },
  {
    method: 'POST',
    url: '/device-tags',
    handler: (ctx) => {
      const created = {
        id: `TAG-${seq(deviceTags.length + 1, 2)}`,
        name: ctx.body.name as string,
        color: (ctx.body.color as string) || '#2563EB',
        deviceCount: 0
      }
      deviceTags.push(created)
      return created
    }
  },
  {
    method: 'DELETE',
    url: '/device-tags/:id',
    handler: (ctx) => {
      const idx = deviceTags.findIndex((x) => x.id === ctx.params.id)
      if (idx === -1) throw new Error('标签不存在')
      deviceTags.splice(idx, 1)
      return { id: ctx.params.id }
    }
  },
  {
    method: 'POST',
    url: '/devices/:id/tags',
    handler: (ctx) => {
      const d = devices.find((x) => x.id === ctx.params.id)
      if (!d) throw new Error('设备不存在')
      d.tagIds = (ctx.body.tagIds as string[]) || []
      return d
    }
  },

  // 设备状态概览
  {
    method: 'GET',
    url: '/devices/statistics/overview',
    handler: (ctx) => {
      const scope = ctx.query.productLineCode
        ? devices.filter((d) => d.productLineCode === ctx.query.productLineCode)
        : devices
      const byStatus = countBy(scope, (d) => d.status)
      return {
        total: scope.length,
        online: scope.filter((d) => d.status === 'ONLINE').length,
        offline: byStatus.OFFLINE || 0,
        alarm: byStatus.ALARM || 0,
        sleep: byStatus.SLEEP || 0,
        pending: byStatus.PENDING_ACTIVATE || 0,
        disabled: byStatus.DISABLED || 0,
        onlineRate: percent(scope.filter((d) => d.online).length, scope.length)
      }
    }
  },

  // 设备状态监控（实时列表）
  {
    method: 'GET',
    url: '/devices/monitor/realtime',
    handler: (ctx) => {
      const list = devices.map((d) => ({
        ...d,
        // 模拟实时抖动
        cpuUsage: Number((d.cpuUsage + randFloat(-4, 4, 1)).toFixed(1)),
        memUsage: Number(Math.min(99, Math.max(1, d.memUsage + randFloat(-3, 3, 1))).toFixed(1)),
        lastHeartbeat: d.online ? fmt(new Date(Date.now() - randInt(3, 90) * 1000)) : d.lastHeartbeat
      }))
      return queryList(list as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['sn', 'name', 'model'],
        filters: [
          { field: 'status', query: ctx.query.status, type: 'array' },
          { field: 'productLineCode', query: ctx.query.productLineCode, type: 'array' }
        ]
      } as never)
    }
  },

  // 区域分布
  {
    method: 'GET',
    url: '/devices/statistics/region',
    handler: () => {
      const byRegion = countBy(devices, (d) => d.region)
      const list = Object.entries(byRegion)
        .map(([region, count]) => ({
          region,
          count,
          online: devices.filter((d) => d.region === region && d.online).length,
          alarm: devices.filter((d) => d.region === region && d.status === 'ALARM').length
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 15)
      return list
    }
  },

  // 远程操作（重启 / 复位 / 配置下发）
  {
    method: 'POST',
    url: '/devices/:id/actions',
    handler: (ctx) => {
      const d = devices.find((x) => x.id === ctx.params.id)
      if (!d) throw new Error('设备不存在')
      const action = ctx.body.action as string
      const map: Record<string, string> = {
        reboot: '远程重启指令已下发',
        reset: '远程复位指令已下发',
        sync: '配置同步指令已下发',
        upgrade: '固件升级指令已下发'
      }
      return {
        action,
        message: map[action] || '指令已下发',
        acceptedAt: fmt(new Date())
      }
    }
  },

  // 设备远程配置模板
  { method: 'GET', url: '/config-templates', handler: () => configTemplates },
  {
    method: 'POST',
    url: '/config-templates',
    handler: (ctx) => {
      const created: ConfigT = {
        id: `CFT-${seq(configTemplates.length + 1, 3)}`,
        name: ctx.body.name as string,
        productLineCode: ctx.body.productLineCode as string,
        version: 'v1.0',
        params: (ctx.body.params as ConfigT['params']) || [],
        createdAt: fmt(new Date())
      }
      configTemplates.push(created)
      return created
    }
  },
  { method: 'GET', url: '/config-tasks', handler: (ctx) => queryList(configTasks as unknown as Record<string, unknown>[], ctx.query, { searchFields: ['name', 'templateName'] } as never) },
  {
    method: 'POST',
    url: '/config-tasks',
    handler: (ctx) => {
      const tpl = configTemplates.find((t) => t.id === ctx.body.templateId)
      const ids = (ctx.body.deviceIds as string[]) || []
      const created: ConfigTask = {
        id: `CFG-${seq(configTasks.length + 1, 4)}`,
        name: (ctx.body.name as string) || `${tpl?.name || '配置'} 批量下发`,
        templateId: (ctx.body.templateId as string) || '',
        templateName: tpl?.name || '',
        productLineCode: tpl?.productLineCode || 'GW',
        deviceIds: ids,
        deviceTotal: ids.length,
        successCount: 0,
        failCount: 0,
        pendingCount: ids.length,
        status: 'PENDING',
        createdBy: userNameById(pick(ACTIVE_USERS).id),
        createdAt: fmt(new Date()),
        finishedAt: null
      }
      configTasks.unshift(created)
      return created
    }
  },

  // 设备可选项（供选择器使用）
  {
    method: 'GET',
    url: '/devices/options/models',
    handler: (ctx) => {
      const list = firmwares.map((f) => f.model)
      const unique = Array.from(new Set(list))
      return unique.map((model) => ({
        model,
        productLineCode: firmwares.find((f) => f.model === model)?.productLineCode || '',
        count: devices.filter((d) => d.model === model).length
      }))
    }
  },
  {
    method: 'GET',
    url: '/devices/options/firmware-versions',
    handler: (ctx) => {
      const model = ctx.query.model as string
      const list = model ? firmwares.filter((f) => f.model === model) : firmwares
      return Array.from(new Set(list.map((f) => f.version)))
    }
  },
  {
    method: 'GET',
    url: '/devices/options/terminals',
    handler: () => terminalModels.map((t) => ({ id: t.id, label: `${t.model}（${t.osVersion}）`, platform: t.platform }))
  },
  {
    method: 'GET',
    url: '/devices/statistics/uptime-top',
    handler: () => {
      const list = [...devices].sort((a, b) => b.uptimeHours - a.uptimeHours).slice(0, 10)
      return list.map((d) => ({ id: d.id, name: d.name, model: d.model, uptimeHours: d.uptimeHours }))
    }
  },
  {
    method: 'GET',
    url: '/devices/statistics/tag-distribution',
    handler: () => deviceTags.map((t) => ({ name: t.name, value: t.deviceCount, color: t.color })),
  }
]

export { sumBy }

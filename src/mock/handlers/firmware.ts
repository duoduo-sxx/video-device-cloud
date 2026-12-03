// ============================================================
// 固件 / OTA Mock 处理器
// ============================================================
import { createCrud } from './utils'
import type { MockHandler } from '../types'
import { queryList, countBy, percent } from '../helper'
import { firmwares, otaTasks, upgradeRecords, devices, MODEL_META, userNameById, ACTIVE_USERS } from '../db'
import { pick, randInt, randomHex, fmt, seq, chance } from '../random'
import type { Firmware, OtaTask, ChangeItem } from '@/types/models'

const firmwareCrud = createCrud<Firmware>({
  list: firmwares,
  path: '/firmwares',
  idPrefix: 'FW',
  searchFields: ['model', 'version', 'releasedBy'],
  filters: [
    { field: 'productLineCode', query: 'productLineCode', type: 'array' },
    { field: 'model', query: 'model', type: 'array' },
    { field: 'type', query: 'type', type: 'array' },
    { field: 'status', query: 'status', type: 'array' },
    { field: 'releasedAt', query: 'releasedRange', type: 'dateRange' }
  ],
  defaultSort: { field: 'releasedAt', order: 'desc' },
  onCreate: (body) => ({
    ...(body as unknown as Firmware),
    id: `FW-${seq(randInt(100, 999), 3)}`,
    md5: randomHex(32),
    sha256: randomHex(64),
    changeLog: (body.changeLog as ChangeItem[]) || [],
    deviceCount: 0,
    upgradeSuccessRate: 0,
    downloadCount: 0,
    releasedAt: fmt(new Date())
  }),
  onDelete: (target) => {
    if (target.status === 'PUBLISHED' || target.status === 'GRAYING') {
      return '已发布/灰度中的固件版本不允许删除，请先下架'
    }
    return null
  }
})

export const firmwareHandlers: MockHandler[] = [
  ...firmwareCrud,

  // 按型号取固件列表（下拉用）
  {
    method: 'GET',
    url: '/firmwares/options/by-model',
    handler: (ctx) => {
      const model = ctx.query.model as string
      const list = model ? firmwares.filter((f) => f.model === model) : firmwares
      return list
        .filter((f) => ['PUBLISHED', 'GRAYING'].includes(f.status))
        .map((f) => ({
          id: f.id,
          version: f.version,
          type: f.type,
          status: f.status,
          fileSize: f.fileSize,
          minFirmwareVersion: f.minFirmwareVersion,
          minHardwareVersion: f.minHardwareVersion,
          upgradeSuccessRate: f.upgradeSuccessRate,
          releasedAt: f.releasedAt
        }))
    }
  },

  // 版本对比
  {
    method: 'GET',
    url: '/firmwares/compare',
    handler: (ctx) => {
      const a = firmwares.find((f) => f.id === ctx.query.left)
      const b = firmwares.find((f) => f.id === ctx.query.right)
      if (!a || !b) throw new Error('请选择两个有效的固件版本进行对比')
      const onlyA = a.changeLog.filter((x) => !b.changeLog.some((y) => y.desc === x.desc))
      const onlyB = b.changeLog.filter((x) => !a.changeLog.some((y) => y.desc === x.desc))
      return {
        left: { id: a.id, version: a.version, model: a.model, type: a.type, status: a.status, fileSize: a.fileSize, releasedAt: a.releasedAt, downloadCount: a.downloadCount, upgradeSuccessRate: a.upgradeSuccessRate },
        right: { id: b.id, version: b.version, model: b.model, type: b.type, status: b.status, fileSize: b.fileSize, releasedAt: b.releasedAt, downloadCount: b.downloadCount, upgradeSuccessRate: b.upgradeSuccessRate },
        onlyLeft: onlyA,
        onlyRight: onlyB,
        sizeDiff: b.fileSize - a.fileSize
      }
    }
  },

  // 固件发布统计
  {
    method: 'GET',
    url: '/firmwares/statistics/summary',
    handler: () => {
      const byStatus = countBy(firmwares, (f) => f.status)
      const byType = countBy(firmwares, (f) => f.type)
      return {
        total: firmwares.length,
        published: byStatus.PUBLISHED || 0,
        graying: byStatus.GRAYING || 0,
        draft: byStatus.DRAFT || 0,
        offline: (byStatus.OFFLINE || 0) + (byStatus.DEPRECATED || 0),
        byType: Object.entries(byType).map(([type, value]) => ({ type, value }))
      }
    }
  },

  // 固件 upgrade 趋势
  {
    method: 'GET',
    url: '/firmwares/:id/upgrade-trend',
    handler: (ctx) => {
      const days = Array.from({ length: 14 }, (_, i) => {
        const d = new Date(Date.now() - (13 - i) * 86400000)
        return {
          date: `${d.getMonth() + 1}-${d.getDate()}`,
          success: randInt(20, 180),
          failed: randInt(0, 18)
        }
      })
      return days
    }
  },

  // ---------------- OTA ----------------
  {
    method: 'GET',
    url: '/ota-tasks',
    handler: (ctx) =>
      queryList(otaTasks as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['id', 'name', 'firmwareVersion', 'deviceModel', 'createdBy'],
        filters: [
          { field: 'status', query: ctx.query.status, type: 'array' },
          { field: 'strategy', query: ctx.query.strategy, type: 'array' },
          { field: 'productLineCode', query: ctx.query.productLineCode, type: 'array' },
          { field: 'deviceModel', query: ctx.query.deviceModel, type: 'array' },
          { field: 'createdAt', query: ctx.query.createdRange, type: 'dateRange' }
        ],
        defaultSort: { field: 'createdAt', order: 'desc' }
      } as never)
  },
  {
    method: 'GET',
    url: '/ota-tasks/:id',
    handler: (ctx) => {
      const task = otaTasks.find((t) => t.id === ctx.params.id)
      if (!task) throw new Error('OTA 任务不存在')
      return task
    }
  },
  {
    method: 'POST',
    url: '/ota-tasks',
    handler: (ctx) => {
      const fw = firmwares.find((f) => f.id === ctx.body.firmwareId)
      const ids = (ctx.body.deviceIds as string[]) || []
      const created: OtaTask = {
        id: `OTA-${fmt(new Date()).slice(0, 10).replace(/-/g, '')}-${seq(otaTasks.length + 1, 3)}`,
        name: (ctx.body.name as string) || `${fw?.model || ''} ${fw?.version || ''} 升级任务`,
        firmwareId: (ctx.body.firmwareId as string) || '',
        firmwareVersion: fw?.version || '',
        productLineCode: fw?.productLineCode || 'GW',
        deviceModel: fw?.model || '',
        deviceScope: (ctx.body.deviceScope as OtaTask['deviceScope']) || { type: 'MANUAL', deviceIds: ids },
        deviceTotal: ids.length,
        deviceOnline: devices.filter((d) => ids.includes(d.id) && d.online).length,
        strategy: (ctx.body.strategy as string) || 'IMMEDIATE',
        batchConfig: (ctx.body.batchConfig as OtaTask['batchConfig']) || {
          batches: [100],
          pauseOnFailRate: 5,
          timeoutMinutes: 30,
          allowRollback: true
        },
        scheduledAt: (ctx.body.scheduledAt as string) || null,
        status: (ctx.body.scheduledAt as string) ? 'PENDING' : 'RUNNING',
        progress: { success: 0, failed: 0, pending: ids.length, total: ids.length },
        successRate: 0,
        failReasonTop: [],
        createdBy: userNameById(pick(ACTIVE_USERS).id),
        createdAt: fmt(new Date()),
        startedAt: (ctx.body.scheduledAt as string) ? null : fmt(new Date()),
        finishedAt: null
      }
      otaTasks.unshift(created)
      return created
    }
  },
  {
    method: 'POST',
    url: '/ota-tasks/:id/actions',
    handler: (ctx) => {
      const task = otaTasks.find((t) => t.id === ctx.params.id)
      if (!task) throw new Error('OTA 任务不存在')
      const action = ctx.body.action as string
      const allowedMap: Record<string, string[]> = {
        pause: ['RUNNING', 'PENDING'],
        resume: ['PAUSED'],
        terminate: ['RUNNING', 'PAUSED', 'PENDING'],
        retry: ['PARTIAL_FAILED', 'TERMINATED', 'SUCCESS']
      }
      if (allowedMap[action] && !allowedMap[action].includes(task.status)) {
        throw new Error(`当前状态（${task.status}）不支持该操作`)
      }
      if (action === 'pause') task.status = 'PAUSED'
      if (action === 'resume') task.status = 'RUNNING'
      if (action === 'terminate') {
        task.status = 'TERMINATED'
        task.finishedAt = fmt(new Date())
      }
      if (action === 'retry') {
        task.status = 'RUNNING'
        task.progress.pending += task.progress.failed
        task.progress.failed = 0
        task.failReasonTop = []
      }
      if (action === 'rollback') {
        task.status = 'TERMINATED'
        task.finishedAt = fmt(new Date())
      }
      return { ...task, actionMessage: `操作 ${action} 已执行` }
    }
  },
  // OTA 进度（轮询模拟递增）
  {
    method: 'GET',
    url: '/ota-tasks/:id/progress',
    handler: (ctx) => {
      const task = otaTasks.find((t) => t.id === ctx.params.id)
      if (!task) throw new Error('OTA 任务不存在')
      if (task.status === 'RUNNING' && task.progress.pending > 0) {
        const step = Math.min(task.progress.pending, randInt(1, 6))
        const failedStep = chance(0.15) ? 1 : 0
        task.progress.success += step - failedStep
        task.progress.failed += failedStep
        task.progress.pending -= step
        if (task.progress.pending <= 0) {
          task.status = task.progress.failed > 0 ? 'PARTIAL_FAILED' : 'SUCCESS'
          task.finishedAt = fmt(new Date())
        }
        const done = task.progress.success + task.progress.failed
        task.successRate = done > 0 ? Number(((task.progress.success / done) * 100).toFixed(1)) : 0
      }
      return {
        status: task.status,
        progress: task.progress,
        successRate: task.successRate,
        failReasonTop: task.failReasonTop
      }
    }
  },
  {
    method: 'GET',
    url: '/ota-tasks/statistics/summary',
    handler: () => {
      const running = otaTasks.filter((t) => t.status === 'RUNNING').length
      const totalDevices = otaTasks.reduce((s, t) => s + t.progress.total, 0)
      const successDevices = otaTasks.reduce((s, t) => s + t.progress.success, 0)
      const failedDevices = otaTasks.reduce((s, t) => s + t.progress.failed, 0)
      return {
        total: otaTasks.length,
        running,
        pending: otaTasks.filter((t) => t.status === 'PENDING').length,
        success: otaTasks.filter((t) => t.status === 'SUCCESS').length,
        partialFailed: otaTasks.filter((t) => t.status === 'PARTIAL_FAILED').length,
        totalDevices,
        successDevices,
        failedDevices,
        overallSuccessRate: percent(successDevices, successDevices + failedDevices)
      }
    }
  },

  // ---------------- 升级记录 ----------------
  {
    method: 'GET',
    url: '/upgrade-records',
    handler: (ctx) =>
      queryList(upgradeRecords as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['id', 'deviceSn', 'deviceName'],
        filters: [
          { field: 'otaTaskId', query: ctx.query.otaTaskId, type: 'equals' },
          { field: 'result', query: ctx.query.result, type: 'array' },
          { field: 'startedAt', query: ctx.query.startedRange, type: 'dateRange' }
        ],
        defaultSort: { field: 'startedAt', order: 'desc' }
      } as never)
  },
  {
    method: 'GET',
    url: '/upgrade-records/statistics/fail-reasons',
    handler: (ctx) => {
      const taskId = ctx.query.otaTaskId as string
      const scope = taskId ? upgradeRecords.filter((r) => r.otaTaskId === taskId) : upgradeRecords
      const byReason = countBy(
        scope.filter((r) => r.result === 'FAILED'),
        (r) => r.failReason || 'UNKNOWN'
      )
      return Object.entries(byReason).map(([reason, value]) => ({ reason, value }))
    }
  },

  // 可选设备（OTA 向导：按条件筛选可升级设备）
  {
    method: 'POST',
    url: '/ota-tasks/preview-devices',
    handler: (ctx) => {
      const model = ctx.body.model as string
      const fwVersion = ctx.body.minFirmwareVersion as string
      const region = ctx.body.region as string
      const groupIds = (ctx.body.groupIds as string[]) || []
      const selected = (ctx.body.deviceIds as string[]) || []

      let pool = devices
      if (model) pool = pool.filter((d) => d.model === model)
      if (region) pool = pool.filter((d) => d.region === region)
      if (groupIds.length) pool = pool.filter((d) => d.groupId && groupIds.includes(d.groupId))

      const result = pool.map((d) => {
        const reasons: string[] = []
        if (!d.online) reasons.push('设备离线')
        if (d.battery !== null && d.battery < 30) reasons.push('电量低于 30%')
        if (d.firmwareVersion === fwVersion) reasons.push('已是最新版本')
        if (d.status === 'DISABLED') reasons.push('设备已停用')
        if (d.status === 'PENDING_ACTIVATE') reasons.push('设备未激活')
        if (selected.length && !selected.includes(d.id)) return null
        return {
          id: d.id,
          sn: d.sn,
          name: d.name,
          model: d.model,
          firmwareVersion: d.firmwareVersion,
          online: d.online,
          battery: d.battery,
          status: d.status,
          region: d.region,
          eligible: reasons.length === 0,
          reasons
        }
      }).filter(Boolean)

      const list = result as {
        eligible: boolean
      }[]
      return {
        list: result,
        total: list.length,
        eligible: list.filter((x) => x.eligible).length,
        online: list.filter((x) => x.eligible).length,
        ineligible: list.filter((x) => !x.eligible).length
      }
    }
  },

  { method: 'GET', url: '/firmware/options/models', handler: () => MODEL_META.map((m) => ({ model: m.model, productLineCode: m.productLineCode })) }
]

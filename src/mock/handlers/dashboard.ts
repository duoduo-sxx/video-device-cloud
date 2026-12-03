// ============================================================
// 工作台 Mock 处理器：核心指标 / 图表 / 待办 / 告警
// ============================================================
import type { MockHandler } from '../types'
import { countBy, percent, avgBy } from '../helper'
import {
  devices, otaTasks, upgradeRecords, workorders, testPlans, testExecutions, defects,
  compatibilityRecords, compatibilityCoverage, notifications, knowledgeArticles,
  firmwares, customers, ACTIVE_USERS, userNameById
} from '../db'
import { PRODUCT_LINES } from '@/types/enums'
import { pick, randInt, fmt } from '../random'

function scope<T extends { productLineCode?: string }>(param: unknown, list: T[]): T[] {
  if (!param) return list
  return list.filter((i) => i.productLineCode === param)
}

export const dashboardHandlers: MockHandler[] = [
  {
    method: 'GET',
    url: '/dashboard/overview',
    handler: (ctx) => {
      const line = ctx.query.productLineCode as string | undefined
      const devScope = scope(line, devices)
      const otaScope = scope(line, otaTasks)
      const woScope = workorders
      const planScope = scope(line, testPlans)
      const cov = compatibilityCoverage()

      const online = devScope.filter((d) => d.online).length
      const runningOta = otaScope.filter((t) => t.status === 'RUNNING').length
      const pendingWo = woScope.filter((w) => ['PENDING', 'ACCEPTED', 'PROCESSING'].includes(w.status)).length
      const runningPlan = planScope.filter((p) => p.status === 'RUNNING').length

      const coverRate = line
        ? (() => {
            const list = compatibilityRecords.filter(
              (r) => devScope.some((d) => d.model === r.deviceModel)
            )
            return percent(list.filter((r) => ['FULL', 'COMPATIBLE'].includes(r.level)).length, list.length)
          })()
        : percent(cov.full + cov.compatible, cov.total)

      return {
        deviceTotal: devScope.length,
        deviceOnline: online,
        onlineRate: percent(online, devScope.length),
        compatCoverage: coverRate,
        runningOta,
        pendingWorkorder: pendingWo,
        runningPlan,
        todayAlarm: devScope.filter((d) => d.status === 'ALARM').length,
        // 环比（模拟上月同期）
        compare: {
          deviceTotal: 4.2,
          onlineRate: 1.1,
          compatCoverage: 2.6,
          runningOta: -8.3,
          pendingWorkorder: -5.4,
          todayAlarm: -12.5
        }
      }
    }
  },
  {
    method: 'GET',
    url: '/dashboard/charts',
    handler: (ctx) => {
      const cov = compatibilityCoverage()
      // 兼容等级分布
      const compatDistribution = [
        { name: '完全兼容', value: cov.full, level: 'FULL' },
        { name: '兼容', value: cov.compatible, level: 'COMPATIBLE' },
        { name: '部分兼容', value: cov.partial, level: 'PARTIAL' },
        { name: '不兼容', value: cov.incompatible, level: 'INCOMPATIBLE' },
        { name: '待测', value: cov.untested, level: 'UNTESTED' },
        { name: '不适用', value: cov.na, level: 'NOT_APPLICABLE' }
      ]

      // 近 30 天在线趋势
      const onlineTrend = Array.from({ length: 30 }, (_, i) => {
        const d = new Date(Date.now() - (29 - i) * 86400000)
        const base = devices.length
        const rate = 58 + Math.sin(i / 3) * 4 + randInt(-2, 3)
        return {
          date: `${d.getMonth() + 1}-${d.getDate()}`,
          online: Math.round((base * rate) / 100),
          offline: Math.round((base * (100 - rate)) / 100)
        }
      })

      // OTA 成功率（近 8 个任务）
      const otaSuccess = otaTasks.slice(0, 8).reverse().map((t) => ({
        name: t.firmwareVersion,
        taskId: t.id,
        success: t.progress.success,
        failed: t.progress.failed,
        rate: t.successRate
      }))

      // 工单量趋势（近 12 个月）
      const woTrend = Array.from({ length: 12 }, (_, i) => {
        const d = new Date(new Date().getFullYear(), new Date().getMonth() - (11 - i), 1)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        const list = workorders.filter((w) => w.createdAt.startsWith(key))
        return {
          month: key.slice(5),
          total: list.length,
          closed: list.filter((w) => w.status === 'CLOSED').length,
          overdue: list.filter((w) => w.slaState === 'OVERDUE').length
        }
      })

      // SLA 达成率
      const slaRate = percent(workorders.filter((w) => w.slaState !== 'OVERDUE').length, workorders.length)

      // 产品线设备分布
      const productLineDist = PRODUCT_LINES.map((p) => ({
        name: p.label,
        code: p.value,
        value: devices.filter((d) => d.productLineCode === p.value).length,
        color: p.color
      }))

      return {
        compatDistribution,
        onlineTrend,
        otaSuccess,
        woTrend,
        slaRate,
        productLineDist,
        deviceStatusDist: Object.entries(countBy(devices, (d) => d.status)).map(([status, value]) => ({ status, value }))
      }
    }
  },
  {
    method: 'GET',
    url: '/dashboard/todos',
    handler: () => {
      const pendingOta = otaTasks.filter((t) => t.status === 'PENDING').slice(0, 5)
      const myWorkorders = workorders
        .filter((w) => ['PENDING', 'PROCESSING', 'WAIT_CONFIRM'].includes(w.status))
        .sort((a, b) => a.resolveDeadline.localeCompare(b.resolveDeadline))
        .slice(0, 6)
      const planTodos = testPlans.filter((p) => p.status === 'RUNNING' || p.status === 'BLOCKED').slice(0, 5)
      const riskyOta = otaTasks.filter((t) => t.status === 'RUNNING' && t.successRate < 90).slice(0, 3)

      return {
        pendingOta: pendingOta.map((t) => ({ id: t.id, name: t.name, deviceTotal: t.deviceTotal, createdAt: t.createdAt, strategy: t.strategy })),
        workorders: myWorkorders.map((w) => ({
          id: w.id,
          title: w.title,
          priority: w.priority,
          status: w.status,
          slaState: w.slaState,
          resolveDeadline: w.resolveDeadline,
          customerName: w.customerName
        })),
        plans: planTodos.map((p) => ({ id: p.id, name: p.name, progress: p.progress, status: p.status, endDate: p.endDate })),
        riskyOta: riskyOta.map((t) => ({ id: t.id, name: t.name, successRate: t.successRate, progress: t.progress })),
        counts: {
          pendingOta: otaTasks.filter((t) => t.status === 'PENDING').length,
          workorders: workorders.filter((w) => ['PENDING', 'PROCESSING', 'WAIT_CONFIRM'].includes(w.status)).length,
          plans: testPlans.filter((p) => p.status === 'RUNNING' || p.status === 'BLOCKED').length
        }
      }
    }
  },
  {
    method: 'GET',
    url: '/dashboard/alarms',
    handler: () => {
      const offline = devices
        .filter((d) => d.status === 'OFFLINE')
        .slice(0, 8)
        .map((d) => ({
          id: `ALM-${d.id}`,
          type: 'DEVICE_OFFLINE',
          level: 'ERROR',
          title: `${d.model} 设备离线`,
          content: `${d.name}（${d.sn}）已离线，最后心跳 ${d.lastHeartbeat}`,
          bizId: d.id,
          createdAt: d.lastHeartbeat
        }))

      const riskOta = otaTasks
        .filter((t) => t.status === 'RUNNING' && t.successRate > 0 && t.successRate < 92)
        .slice(0, 4)
        .map((t) => ({
          id: `ALM-${t.id}`,
          type: 'OTA_FAIL_RATE',
          level: 'WARNING',
          title: 'OTA 任务失败率偏高',
          content: `任务「${t.name}」当前成功率 ${t.successRate}%，失败 ${t.progress.failed} 台`,
          bizId: t.id,
          createdAt: t.startedAt || t.createdAt
        }))

      const slaRisk = workorders
        .filter((w) => w.slaState === 'WARNING')
        .slice(0, 5)
        .map((w) => ({
          id: `ALM-${w.id}`,
          type: 'SLA_WARNING',
          level: 'WARNING',
          title: '工单 SLA 即将超时',
          content: `${w.id}「${w.title}」距离解决时限不足 20%`,
          bizId: w.id,
          createdAt: w.resolveDeadline
        }))

      const compatAlarm = compatibilityRecords
        .filter((r) => r.level === 'INCOMPATIBLE')
        .slice(0, 4)
        .map((r) => ({
          id: `ALM-${r.id}`,
          type: 'COMPAT_ABNORMAL',
          level: 'ERROR',
          title: '兼容性异常',
          content: `${r.deviceModel} ${r.firmwareVersion} 在 ${r.terminalModel}（${r.osVersion}）上判定为不兼容`,
          bizId: r.id,
          createdAt: r.verifiedAt
        }))

      const list = [...offline, ...riskOta, ...slaRisk, ...compatAlarm]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 20)

      return {
        list,
        counts: {
          error: list.filter((x) => x.level === 'ERROR').length,
          warning: list.filter((x) => x.level === 'WARNING').length,
          total: list.length
        }
      }
    }
  },
  {
    method: 'GET',
    url: '/dashboard/quick-stats',
    handler: () => {
      const cov = compatibilityCoverage()
      return {
        firmwareTotal: firmwares.length,
        customerTotal: customers.length,
        knowledgeTotal: knowledgeArticles.length,
        defectOpen: defects.filter((d) => d.status !== 'CLOSED').length,
        executionToday: testExecutions.filter((e) => e.executedAt.startsWith(fmt(new Date()).slice(0, 10))).length,
        unreadNotice: notifications.filter((n) => !n.read).length,
        compatRecords: cov.total,
        upgradeRecordsToday: upgradeRecords.filter((r) => r.startedAt.startsWith(fmt(new Date()).slice(0, 10))).length,
        topContributors: ACTIVE_USERS.slice(0, 5).map((u) => ({ id: u.id, name: u.name, deptName: u.deptName }))
      }
    }
  },
  {
    method: 'GET',
    url: '/dashboard/recent-activity',
    handler: () => {
      const list = [
        ...workorders.slice(0, 6).map((w) => ({
          type: 'WORKORDER',
          title: `工单「${w.title}」更新`,
          desc: `${w.customerName} · ${w.status}`,
          time: w.createdAt,
          bizId: w.id
        })),
        ...otaTasks.slice(0, 5).map((t) => ({
          type: 'OTA',
          title: `OTA 任务「${t.name}」`,
          desc: `进度 ${t.progress.success}/${t.progress.total}，成功率 ${t.successRate}%`,
          time: t.startedAt || t.createdAt,
          bizId: t.id
        })),
        ...defects.slice(0, 5).map((d) => ({
          type: 'DEFECT',
          title: `缺陷「${d.title}」`,
          desc: `${d.severity} · ${d.status}`,
          time: d.foundAt,
          bizId: d.id
        })),
        ...knowledgeArticles.slice(0, 4).map((k) => ({
          type: 'KB',
          title: `知识库「${k.title}」`,
          desc: `${k.author} 更新`,
          time: k.updatedAt,
          bizId: k.id
        }))
      ]
      return list.sort((a, b) => b.time.localeCompare(a.time)).slice(0, 18)
    }
  }
]

export { randInt, pick }

// ============================================================
// 数据分析 Mock 处理器（兼容 / 设备 / OTA / 工单 / 缺陷）
// ============================================================
import type { MockHandler } from '../types'
import { countBy, percent, avgBy } from '../helper'
import {
  devices, otaTasks, upgradeRecords, workorders, defects, testExecutions,
  compatibilityRecords, compatibilityCoverage, MODEL_META, terminalTypes,
  firmwares
} from '../db'
import { PRODUCT_LINES } from '@/types/enums'
import { randInt } from '../random'

function monthKeys(n = 12): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(new Date().getFullYear(), new Date().getMonth() - (n - 1 - i), 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
}

export const analysisHandlers: MockHandler[] = [
  // ---------------- 兼容性分析 ----------------
  {
    method: 'GET',
    url: '/analysis/compat',
    handler: (ctx) => {
      const cov = compatibilityCoverage()
      const months = monthKeys(12)
      const trend = months.map((m) => {
        const list = compatibilityRecords.filter((r) => r.verifiedAt.startsWith(m))
        return {
          month: m.slice(5),
          total: list.length,
          full: list.filter((r) => r.level === 'FULL').length,
          incompatible: list.filter((r) => r.level === 'INCOMPATIBLE').length,
          rate: list.length ? percent(list.filter((r) => ['FULL', 'COMPATIBLE'].includes(r.level)).length, list.length) : 0
        }
      })

      const byModel = MODEL_META.map((m) => {
        const list = compatibilityRecords.filter((r) => r.deviceModel === m.model)
        return {
          model: m.model,
          productLineCode: m.productLineCode,
          total: list.length,
          full: list.filter((r) => r.level === 'FULL').length,
          compatible: list.filter((r) => r.level === 'COMPATIBLE').length,
          partial: list.filter((r) => r.level === 'PARTIAL').length,
          incompatible: list.filter((r) => r.level === 'INCOMPATIBLE').length,
          untested: list.filter((r) => r.level === 'UNTESTED').length,
          rate: list.length ? percent(list.filter((r) => ['FULL', 'COMPATIBLE'].includes(r.level)).length, list.length) : 0
        }
      })

      const byPlatform = Object.entries(countBy(compatibilityRecords, (r) => r.osVersion.split(' ')[0])).map(
        ([platform, value]) => {
          const list = compatibilityRecords.filter((r) => r.osVersion.startsWith(platform))
          return {
            platform,
            total: value,
            incompatible: list.filter((r) => r.level === 'INCOMPATIBLE').length,
            rate: percent(list.filter((r) => ['FULL', 'COMPATIBLE'].includes(r.level)).length, value)
          }
        }
      )

      const incompatibleTop = Object.entries(
        countBy(compatibilityRecords.filter((r) => r.level === 'INCOMPATIBLE'), (r) => `${r.deviceModel}|${r.terminalModel}`)
      )
        .map(([name, value]) => ({ name: name.replace('|', ' × '), value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 10)

      return { overview: cov, trend, byModel, byPlatform, incompatibleTop, byTerminalType: terminalTypes.map((t) => {
        const list = compatibilityRecords.filter((r) => r.terminalTypeCode === t.code)
        return {
          name: t.name,
          total: list.length,
          full: list.filter((r) => r.level === 'FULL').length,
          compatible: list.filter((r) => r.level === 'COMPATIBLE').length,
          partial: list.filter((r) => r.level === 'PARTIAL').length,
          incompatible: list.filter((r) => r.level === 'INCOMPATIBLE').length
        }
      }) }
    }
  },

  // ---------------- 设备分析 ----------------
  {
    method: 'GET',
    url: '/analysis/device',
    handler: () => {
      const months = monthKeys(12)
      const trend = months.map((m, i) => {
        const rate = 58 + Math.sin(i) * 3 + randInt(-2, 2)
        const fault = 4 + Math.cos(i / 2) * 1.5 + randInt(-1, 1)
        return {
          month: m.slice(5),
          onlineRate: Number(rate.toFixed(1)),
          faultRate: Number(Math.max(0.5, fault).toFixed(1))
        }
      })

      const byModel = MODEL_META.map((m) => {
        const list = devices.filter((d) => d.model === m.model)
        return {
          model: m.model,
          productLineCode: m.productLineCode,
          total: list.length,
          online: list.filter((d) => d.online).length,
          alarm: list.filter((d) => d.status === 'ALARM').length,
          offline: list.filter((d) => d.status === 'OFFLINE').length,
          onlineRate: percent(list.filter((d) => d.online).length, list.length),
          faultRate: percent(list.filter((d) => ['ALARM', 'OFFLINE'].includes(d.status)).length, list.length)
        }
      })

      const byRegion = Object.entries(countBy(devices, (d) => d.region))
        .map(([region, count]) => ({
          region,
          count,
          online: devices.filter((d) => d.region === region && d.online).length,
          alarm: devices.filter((d) => d.region === region && d.status === 'ALARM').length,
          onlineRate: percent(devices.filter((d) => d.region === region && d.online).length, count)
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 12)

      const offlineTop = devices
        .filter((d) => d.status === 'OFFLINE')
        .slice(0, 10)
        .map((d) => ({ id: d.id, name: d.name, model: d.model, customerName: d.customerName, lastHeartbeat: d.lastHeartbeat }))

      return {
        overview: {
          total: devices.length,
          online: devices.filter((d) => d.online).length,
          onlineRate: percent(devices.filter((d) => d.online).length, devices.length),
          faultRate: percent(devices.filter((d) => ['ALARM', 'OFFLINE'].includes(d.status)).length, devices.length),
          alarm: devices.filter((d) => d.status === 'ALARM').length,
          offline: devices.filter((d) => d.status === 'OFFLINE').length
        },
        trend,
        byModel,
        byRegion,
        offlineTop,
        productLineDist: PRODUCT_LINES.map((p) => ({
          name: p.label,
          value: devices.filter((d) => d.productLineCode === p.value).length,
          color: p.color
        })),
        statusDist: Object.entries(countBy(devices, (d) => d.status)).map(([status, value]) => ({ status, value }))
      }
    }
  },

  // ---------------- OTA 分析 ----------------
  {
    method: 'GET',
    url: '/analysis/ota',
    handler: () => {
      const months = monthKeys(12)
      const trend = months.map((m) => {
        const list = upgradeRecords.filter((r) => r.startedAt.startsWith(m))
        const success = list.filter((r) => r.result === 'SUCCESS').length
        const failed = list.filter((r) => r.result === 'FAILED').length
        return {
          month: m.slice(5),
          success,
          failed,
          rate: success + failed > 0 ? percent(success, success + failed) : 0
        }
      })

      const byVersion = Object.entries(countBy(upgradeRecords, (r) => r.toVersion))
        .map(([version, value]) => ({
          version,
          total: value,
          success: upgradeRecords.filter((r) => r.toVersion === version && r.result === 'SUCCESS').length,
          rate: percent(upgradeRecords.filter((r) => r.toVersion === version && r.result === 'SUCCESS').length, value)
        }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 12)

      const failReasons = Object.entries(
        countBy(upgradeRecords.filter((r) => r.result === 'FAILED'), (r) => r.failReason || 'UNKNOWN')
      ).map(([reason, value]) => ({ reason, value })).sort((a, b) => b.value - a.value)

      const durationBuckets = [
        { name: '≤1 分钟', min: 0, max: 60 },
        { name: '1-3 分钟', min: 60, max: 180 },
        { name: '3-5 分钟', min: 180, max: 300 },
        { name: '5-10 分钟', min: 300, max: 600 },
        { name: '>10 分钟', min: 600, max: 99999 }
      ].map((b) => ({
        name: b.name,
        value: upgradeRecords.filter((r) => r.duration >= b.min && r.duration < b.max).length
      }))

      const totalSuccess = upgradeRecords.filter((r) => r.result === 'SUCCESS').length
      const totalFailed = upgradeRecords.filter((r) => r.result === 'FAILED').length

      return {
        overview: {
          taskTotal: otaTasks.length,
          recordTotal: upgradeRecords.length,
          success: totalSuccess,
          failed: totalFailed,
          pending: upgradeRecords.filter((r) => r.result === 'PENDING').length,
          overallRate: percent(totalSuccess, totalSuccess + totalFailed),
          avgDuration: avgBy(upgradeRecords.filter((r) => r.result === 'SUCCESS'), (r) => r.duration, 0)
        },
        trend,
        byVersion,
        failReasons,
        durationBuckets,
        taskStatusDist: Object.entries(countBy(otaTasks, (t) => t.status)).map(([status, value]) => ({ status, value }))
      }
    }
  },

  // ---------------- 工单分析 ----------------
  {
    method: 'GET',
    url: '/analysis/workorder',
    handler: () => {
      const months = monthKeys(12)
      const trend = months.map((m) => {
        const list = workorders.filter((w) => w.createdAt.startsWith(m))
        return {
          month: m.slice(5),
          total: list.length,
          closed: list.filter((w) => w.status === 'CLOSED').length,
          overdue: list.filter((w) => w.slaState === 'OVERDUE').length,
          avgResponse: avgBy(list.filter((w) => w.firstResponseAt), (w) => (new Date(w.firstResponseAt!).getTime() - new Date(w.createdAt).getTime()) / 60000, 0),
          avgResolve: avgBy(list.filter((w) => w.resolvedAt), (w) => (new Date(w.resolvedAt!).getTime() - new Date(w.createdAt).getTime()) / 60000, 0)
        }
      })

      const closed = workorders.filter((w) => w.status === 'CLOSED')

      return {
        overview: {
          total: workorders.length,
          closed: closed.length,
          overdue: workorders.filter((w) => w.slaState === 'OVERDUE').length,
          warning: workorders.filter((w) => w.slaState === 'WARNING').length,
          slaRate: percent(workorders.filter((w) => w.slaState !== 'OVERDUE').length, workorders.length),
          avgResponse: avgBy(workorders.filter((w) => w.firstResponseAt), (w) => (new Date(w.firstResponseAt!).getTime() - new Date(w.createdAt).getTime()) / 60000, 0),
          avgResolve: avgBy(closed.filter((w) => w.resolvedAt), (w) => (new Date(w.resolvedAt!).getTime() - new Date(w.createdAt).getTime()) / 60000, 0),
          avgSatisfaction: avgBy(closed.filter((w) => w.satisfaction), (w) => w.satisfaction || 0, 2)
        },
        trend,
        byCategory: Object.entries(countBy(workorders, (w) => w.category)).map(([category, value]) => ({ category, value })),
        byPriority: Object.entries(countBy(workorders, (w) => w.priority)).map(([priority, value]) => ({ priority, value })),
        byStatus: Object.entries(countBy(workorders, (w) => w.status)).map(([status, value]) => ({ status, value })),
        bySource: Object.entries(countBy(workorders, (w) => w.source)).map(([source, value]) => ({ source, value })),
        overdueTop: workorders
          .filter((w) => w.slaState === 'OVERDUE')
          .sort((a, b) => b.overdueMinutes - a.overdueMinutes)
          .slice(0, 10)
          .map((w) => ({ id: w.id, title: w.title, customerName: w.customerName, assigneeName: w.assigneeName, priority: w.priority, overdueMinutes: w.overdueMinutes }))
      }
    }
  },

  // ---------------- 缺陷分析 ----------------
  {
    method: 'GET',
    url: '/analysis/defect',
    handler: () => {
      const months = monthKeys(12)
      const trend = months.map((m) => {
        const list = defects.filter((d) => d.foundAt.startsWith(m))
        return {
          month: m.slice(5),
          found: list.length,
          closed: list.filter((d) => d.status === 'CLOSED').length,
          reopen: list.filter((d) => d.reopenCount > 0).length
        }
      })

      const closed = defects.filter((d) => d.closedAt && d.fixedAt)
      const avgFix = avgBy(closed, (d) => (new Date(d.closedAt!).getTime() - new Date(d.foundAt).getTime()) / 3600000, 1)

      return {
        overview: {
          total: defects.length,
          open: defects.filter((d) => d.status !== 'CLOSED').length,
          closed: defects.filter((d) => d.status === 'CLOSED').length,
          reopenRate: percent(defects.filter((d) => d.reopenCount > 0).length, defects.length),
          avgFixHours: avgFix,
          fatal: defects.filter((d) => d.severity === 'FATAL').length
        },
        trend,
        bySeverity: Object.entries(countBy(defects, (d) => d.severity)).map(([severity, value]) => ({ severity, value })),
        byStatus: Object.entries(countBy(defects, (d) => d.status)).map(([status, value]) => ({ status, value })),
        byModule: Object.entries(countBy(defects, (d) => d.module)).map(([module, value]) => ({ module, value })).sort((a, b) => b.value - a.value),
        byModel: Object.entries(countBy(defects, (d) => d.deviceModel)).map(([model, value]) => ({ model, value })).sort((a, b) => b.value - a.value),
        executionResult: Object.entries(countBy(testExecutions, (e) => e.result)).map(([result, value]) => ({ result, value })),
        firmwares: firmwares.slice(0, 8).map((f) => ({ model: f.model, version: f.version }))
      }
    }
  }
]

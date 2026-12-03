// ============================================================
// 终端与兼容性 Mock 处理器
// ============================================================
import { createCrud } from './utils'
import type { MockHandler } from '../types'
import { queryList, countBy, percent } from '../helper'
import {
  terminalTypes, terminalModels, osVersions, compatibilityRecords,
  buildMatrix, compatibilityCoverage, MODEL_META, userNameById, ACTIVE_USERS
} from '../db'
import { pick, randInt, fmt, seq } from '../random'
import type { TerminalModel, CompatibilityRecord, OsVersion } from '@/types/models'

const modelCrud = createCrud<TerminalModel>({
  list: terminalModels,
  path: '/terminal-models',
  idPrefix: 'TM',
  searchFields: ['brand', 'model', 'osVersion'],
  filters: [
    { field: 'terminalTypeCode', query: 'terminalTypeCode', type: 'array' },
    { field: 'platform', query: 'platform', type: 'array' },
    { field: 'brand', query: 'brand', type: 'array' },
    { field: 'status', query: 'status', type: 'array' }
  ],
  defaultSort: { field: 'marketShare', order: 'desc' }
})

const compatCrud = createCrud<CompatibilityRecord>({
  list: compatibilityRecords,
  path: '/compatibilities',
  idPrefix: 'CR',
  searchFields: ['deviceModel', 'terminalModel', 'osVersion', 'conclusion'],
  filters: [
    { field: 'deviceModel', query: 'deviceModel', type: 'array' },
    { field: 'firmwareVersion', query: 'firmwareVersion', type: 'array' },
    { field: 'terminalTypeCode', query: 'terminalTypeCode', type: 'array' },
    { field: 'terminalModelId', query: 'terminalModelId', type: 'array' },
    { field: 'osVersion', query: 'osVersion', type: 'array' },
    { field: 'level', query: 'level', type: 'array' },
    { field: 'status', query: 'status', type: 'array' },
    { field: 'productLineCode', query: 'productLineCode', type: 'array' }
  ],
  defaultSort: { field: 'verifiedAt', order: 'desc' },
  onCreate: (body) => ({
    ...(body as unknown as CompatibilityRecord),
    id: `CR-${seq(randInt(1000, 9999), 5)}`,
    verifiedBy: userNameById(pick(ACTIVE_USERS).id),
    verifiedAt: fmt(new Date()),
    defectIds: [],
    attachments: []
  })
})

export const terminalHandlers: MockHandler[] = [
  ...modelCrud,
  ...compatCrud,

  // 终端类型
  { method: 'GET', url: '/terminal-types', handler: () => terminalTypes },
  {
    method: 'POST',
    url: '/terminal-types',
    handler: (ctx) => {
      const created = {
        id: `TT-${seq(terminalTypes.length + 1, 3)}`,
        code: (ctx.body.code as string) || `CUSTOM_${terminalTypes.length + 1}`,
        name: ctx.body.name as string,
        description: (ctx.body.description as string) || '',
        modelCount: 0,
        status: 'ACTIVE' as const,
        sort: terminalTypes.length + 1
      }
      terminalTypes.push(created)
      return created
    }
  },
  {
    method: 'PUT',
    url: '/terminal-types/:id',
    handler: (ctx) => {
      const t = terminalTypes.find((x) => x.id === ctx.params.id)
      if (!t) throw new Error('终端类型不存在')
      Object.assign(t, ctx.body)
      return t
    }
  },

  // 操作系统版本
  {
    method: 'GET',
    url: '/os-versions',
    handler: (ctx) =>
      queryList(osVersions as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['version', 'codeName'],
        filters: [
          { field: 'platform', query: ctx.query.platform, type: 'array' },
          { field: 'status', query: ctx.query.status, type: 'array' }
        ],
        defaultSort: { field: 'releaseDate', order: 'desc' }
      } as never)
  },
  {
    method: 'PUT',
    url: '/os-versions/:id',
    handler: (ctx) => {
      const o = osVersions.find((x) => x.id === ctx.params.id)
      if (!o) throw new Error('系统版本不存在')
      Object.assign(o, ctx.body)
      return o as OsVersion
    }
  },

  // 终端机型可选项
  {
    method: 'GET',
    url: '/terminal-models/options/all',
    handler: () => terminalModels.map((t) => ({ id: t.id, label: `${t.brand} ${t.model}`, osVersion: t.osVersion, terminalTypeCode: t.terminalTypeCode, platform: t.platform }))
  },
  {
    method: 'GET',
    url: '/terminal-models/options/brands',
    handler: () => Array.from(new Set(terminalModels.map((t) => t.brand))).sort()
  },
  {
    method: 'GET',
    url: '/terminal-models/statistics/platform',
    handler: () => {
      const byPlatform = countBy(terminalModels, (t) => t.platform)
      return Object.entries(byPlatform).map(([platform, value]) => ({ platform, value }))
    }
  },
  {
    method: 'GET',
    url: '/terminal-models/statistics/type',
    handler: () => {
      const byType = countBy(terminalModels, (t) => t.terminalTypeCode)
      return terminalTypes.map((t) => ({
        name: t.name,
        code: t.code,
        value: byType[t.code] || 0,
        share: percent(byType[t.code] || 0, terminalModels.length)
      }))
    }
  },

  // ---------------- 兼容性矩阵 ----------------
  {
    method: 'GET',
    url: '/compat/matrix',
    handler: (ctx) => {
      const { rows, columns } = buildMatrix()
      let filteredRows = rows
      if (ctx.query.deviceModel) {
        const models = Array.isArray(ctx.query.deviceModel) ? ctx.query.deviceModel : [ctx.query.deviceModel]
        filteredRows = filteredRows.filter((r) => models.includes(r.model))
      }
      if (ctx.query.productLineCode) {
        const lines = Array.isArray(ctx.query.productLineCode) ? ctx.query.productLineCode : [ctx.query.productLineCode]
        filteredRows = filteredRows.filter((r) => lines.includes(r.productLineCode))
      }
      if (ctx.query.firmwareVersion) {
        filteredRows = filteredRows.filter((r) => r.firmwareVersion === ctx.query.firmwareVersion)
      }
      let filteredCols = columns
      if (ctx.query.terminalTypeCode) {
        const types = Array.isArray(ctx.query.terminalTypeCode) ? ctx.query.terminalTypeCode : [ctx.query.terminalTypeCode]
        filteredCols = filteredCols.filter((c) => types.includes(c.terminalTypeCode))
      }
      if (ctx.query.platform) {
        const platforms = Array.isArray(ctx.query.platform) ? ctx.query.platform : [ctx.query.platform]
        const ids = terminalModels.filter((t) => platforms.includes(t.platform)).map((t) => t.id)
        filteredCols = filteredCols.filter((c) => ids.includes(c.key.split('__')[0]))
      }
      if (ctx.query.level) {
        const levels = Array.isArray(ctx.query.level) ? ctx.query.level : [ctx.query.level]
        const allowed = new Set<string>()
        filteredRows.forEach((r) => {
          Object.entries(r.cells).forEach(([k, v]) => {
            if (levels.includes(v.level)) allowed.add(`${r.key}__${k}`)
          })
        })
        filteredRows = filteredRows.filter((r) => Object.keys(r.cells).some((k) => allowed.has(`${r.key}__${k}`)))
      }
      // 限制返回行数，避免一次性渲染过多
      const limit = Number(ctx.query.rowLimit || 40)
      return {
        rows: filteredRows.slice(0, limit),
        columns: filteredCols,
        totalRows: filteredRows.length,
        totalColumns: filteredCols.length,
        legend: [
          { level: 'FULL', label: '完全兼容', color: '#16A34A' },
          { level: 'COMPATIBLE', label: '兼容', color: '#2563EB' },
          { level: 'PARTIAL', label: '部分兼容', color: '#F59E0B' },
          { level: 'INCOMPATIBLE', label: '不兼容', color: '#DC2626' },
          { level: 'UNTESTED', label: '待测', color: '#94A3B8' },
          { level: 'NOT_APPLICABLE', label: '不适用', color: '#CBD5E1' }
        ]
      }
    }
  },
  {
    method: 'GET',
    url: '/compat/coverage',
    handler: (ctx) => {
      const scope = ctx.query.productLineCode
        ? compatibilityRecords.filter((r) => r.productLineCode === ctx.query.productLineCode)
        : compatibilityRecords
      const total = scope.length
      const byLevel = countBy(scope, (r) => r.level)
      return {
        ...compatibilityCoverage(),
        scopeTotal: total,
        byLevel: Object.entries(byLevel).map(([level, value]) => ({ level, value })),
        // 按产品线覆盖率
        byProductLine: MODEL_META.map((m) => {
          const list = compatibilityRecords.filter((r) => r.deviceModel === m.model)
          return {
            productLineCode: m.productLineCode,
            model: m.model,
            total: list.length,
            full: list.filter((r) => r.level === 'FULL').length,
            incompatible: list.filter((r) => r.level === 'INCOMPATIBLE').length,
            rate: list.length ? Number(((list.filter((r) => ['FULL', 'COMPATIBLE'].includes(r.level)).length / list.length) * 100).toFixed(1)) : 0
          }
        })
      }
    }
  },
  {
    method: 'GET',
    url: '/compat/statistics/incompatible-top',
    handler: () => {
      const list = compatibilityRecords.filter((r) => r.level === 'INCOMPATIBLE')
      const byModel = countBy(list, (r) => `${r.deviceModel} / ${r.terminalModel}`)
      return Object.entries(byModel)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 10)
    }
  },
  {
    method: 'GET',
    url: '/compat/statistics/by-terminal',
    handler: () => {
      return terminalTypes.map((t) => {
        const list = compatibilityRecords.filter((r) => r.terminalTypeCode === t.code)
        return {
          name: t.name,
          code: t.code,
          total: list.length,
          full: list.filter((r) => r.level === 'FULL').length,
          compatible: list.filter((r) => r.level === 'COMPATIBLE').length,
          partial: list.filter((r) => r.level === 'PARTIAL').length,
          incompatible: list.filter((r) => r.level === 'INCOMPATIBLE').length
        }
      })
    }
  }
]

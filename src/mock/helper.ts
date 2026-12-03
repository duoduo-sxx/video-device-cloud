// ============================================================
// Mock 通用处理助手：分页 / 排序 / 筛选 / 模糊搜索
// ============================================================
import type { PageResult } from '@/types/models'

export interface QueryParams {
  page?: number | string
  pageSize?: number | string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
  keyword?: string
  [key: string]: unknown
}

/** 模糊匹配：忽略大小写，支持多字段 */
export function matchKeyword<T extends Record<string, unknown>>(
  row: T,
  keyword: string | undefined,
  fields: (keyof T)[]
): boolean {
  if (!keyword) return true
  const kw = String(keyword).trim().toLowerCase()
  if (!kw) return true
  return fields.some((f) => {
    const v = row[f]
    if (v === null || v === undefined) return false
    if (Array.isArray(v)) return v.some((i) => String(i).toLowerCase().includes(kw))
    return String(v).toLowerCase().includes(kw)
  })
}

/** 等值筛选（值来自 query，空值忽略） */
export function matchEquals(value: unknown, queryValue: unknown): boolean {
  if (queryValue === undefined || queryValue === null || queryValue === '' || queryValue === 'ALL') return true
  if (Array.isArray(queryValue)) {
    if (queryValue.length === 0) return true
    return queryValue.some((q) => String(q) === String(value))
  }
  return String(value) === String(queryValue)
}

/** 日期区间筛选（query 形如 '2026-01-01,2026-03-01'） */
export function matchDateRange(value: string | null | undefined, range: unknown): boolean {
  if (!range || typeof range !== 'string') return true
  const [start, end] = range.split(',')
  if (!value) return false
  const v = new Date(value.replace(' ', 'T')).getTime()
  if (start && v < new Date(`${start}T00:00:00`).getTime()) return false
  if (end && v > new Date(`${end}T23:59:59`).getTime()) return false
  return true
}

/** 数值区间筛选（query 形如 '10,50'） */
export function matchNumberRange(value: number, range: unknown): boolean {
  if (!range || typeof range !== 'string') return true
  const [min, max] = range.split(',').map((s) => (s === '' ? NaN : Number(s)))
  if (!Number.isNaN(min) && value < min) return false
  if (!Number.isNaN(max) && value > max) return false
  return true
}

/** 排序 */
export function sortList<T extends Record<string, unknown>>(
  list: T[],
  sortBy?: string,
  sortOrder: 'asc' | 'desc' = 'desc'
): T[] {
  if (!sortBy) return list
  const copy = [...list]
  copy.sort((a, b) => {
    const va = a[sortBy]
    const vb = b[sortBy]
    if (va === vb) return 0
    if (va === null || va === undefined) return 1
    if (vb === null || vb === undefined) return -1
    let cmp = 0
    if (typeof va === 'number' && typeof vb === 'number') {
      cmp = va - vb
    } else {
      cmp = String(va).localeCompare(String(vb), 'zh-CN')
    }
    return sortOrder === 'asc' ? cmp : -cmp
  })
  return copy
}

/** 分页 */
export function paginate<T>(list: T[], page = 1, pageSize = 20): PageResult<T> {
  const p = Math.max(1, Number(page) || 1)
  const ps = Math.max(1, Number(pageSize) || 20)
  const start = (p - 1) * ps
  return {
    list: list.slice(start, start + ps),
    total: list.length,
    page: p,
    pageSize: ps
  }
}

/** 一体化：筛选 + 排序 + 分页 */
export function queryList<T extends Record<string, unknown>>(
  source: T[],
  params: QueryParams,
  options: {
    searchFields?: (keyof T)[]
    filters?: { field: keyof T; query: unknown; type?: 'equals' | 'array' | 'dateRange' | 'numberRange' }[]
    defaultSort?: { field: string; order: 'asc' | 'desc' }
  } = {}
): PageResult<T> {
  let list = [...source]

  // 关键词
  if (params.keyword && options.searchFields?.length) {
    list = list.filter((row) => matchKeyword(row, params.keyword as string, options.searchFields!))
  }

  // 条件筛选
  options.filters?.forEach((f) => {
    if (f.query === undefined || f.query === null || f.query === '' ) return
    switch (f.type) {
      case 'dateRange':
        list = list.filter((row) => matchDateRange(row[f.field] as string, f.query))
        break
      case 'numberRange':
        list = list.filter((row) => matchNumberRange(row[f.field] as number, f.query))
        break
      case 'array':
        if (Array.isArray(f.query) && (f.query as unknown[]).length === 0) break
        list = list.filter((row) => matchEquals(row[f.field], f.query))
        break
      default:
        list = list.filter((row) => matchEquals(row[f.field], f.query))
    }
  })

  // 排序
  const sortBy = params.sortBy || options.defaultSort?.field
  const sortOrder = (params.sortOrder as 'asc' | 'desc') || options.defaultSort?.order || 'desc'
  list = sortList(list, sortBy, sortOrder)

  return paginate(list, params.page as number, params.pageSize as number)
}

/** 统计分组数量 */
export function countBy<T>(list: T[], key: (item: T) => string): Record<string, number> {
  return list.reduce<Record<string, number>>((acc, item) => {
    const k = key(item)
    acc[k] = (acc[k] || 0) + 1
    return acc
  }, {})
}

/** 求和 */
export function sumBy<T>(list: T[], key: (item: T) => number): number {
  return list.reduce((s, item) => s + (key(item) || 0), 0)
}

/** 平均值（保留 digits 位） */
export function avgBy<T>(list: T[], key: (item: T) => number, digits = 1): number {
  if (!list.length) return 0
  return Number((sumBy(list, key) / list.length).toFixed(digits))
}

/** 百分比 */
export function percent(part: number, total: number, digits = 1): number {
  if (!total) return 0
  return Number(((part / total) * 100).toFixed(digits))
}

/** 唯一 id 生成 */
let idCounter = 100000
export function uid(prefix = 'ID'): string {
  idCounter += 1
  return `${prefix}-${idCounter}`
}

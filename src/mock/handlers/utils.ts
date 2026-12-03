// ============================================================
// 通用 CRUD 处理器工厂 —— 大幅减少重复代码
// ============================================================
import { queryList, type QueryParams } from '../helper'
import type { MockHandler, MockContext } from '../types'

interface CrudOptions<T extends { id: string }> {
  /** 集合本身（内存引用，增删改直接生效） */
  list: T[]
  /** 基础路径，如 '/devices' */
  path: string
  /** 关键词搜索字段 */
  searchFields?: (keyof T)[]
  /** 条件筛选定义 */
  filters?: { field: keyof T; query: string; type?: 'equals' | 'array' | 'dateRange' | 'numberRange' }[]
  /** 默认排序 */
  defaultSort?: { field: string; order: 'asc' | 'desc' }
  /** 新增时生成主键 */
  idPrefix?: string
  /** 新增时补充默认字段 */
  onCreate?: (body: Record<string, unknown>) => T
  /** 更新时处理字段 */
  onUpdate?: (target: T, body: Record<string, unknown>) => void
  /** 删除前的守卫，返回字符串表示拒绝并给出原因 */
  onDelete?: (target: T) => string | null
}

let idSeq = 900000
function nextId(prefix: string): string {
  idSeq += 1
  return `${prefix}-${idSeq}`
}

export function createCrud<T extends { id: string }>(opts: CrudOptions<T>): MockHandler[] {
  const { list, path, searchFields = [], filters = [], defaultSort, idPrefix = 'ID' } = opts

  const buildQuery = (query: Record<string, unknown>) => {
    const filterDefs = filters.map((f) => ({
      field: f.field,
      query: query[f.query],
      type: f.type
    }))
    return queryList(list as unknown as Record<string, unknown>[], query as QueryParams, {
      searchFields,
      filters: filterDefs,
      defaultSort
    } as never)
  }

  return [
    {
      method: 'GET',
      url: path,
      handler: (ctx: MockContext) => buildQuery(ctx.query)
    },
    {
      method: 'GET',
      url: `${path}/:id`,
      handler: (ctx: MockContext) => {
        const hit = list.find((item) => item.id === ctx.params.id)
        if (!hit) throw new Error(`未找到记录：${ctx.params.id}`)
        return hit
      }
    },
    {
      method: 'POST',
      url: path,
      handler: (ctx: MockContext) => {
        const created = opts.onCreate
          ? opts.onCreate(ctx.body)
          : ({ ...(ctx.body as object), id: nextId(idPrefix) } as T)
        list.unshift(created)
        return created
      }
    },
    {
      method: 'PUT',
      url: `${path}/:id`,
      handler: (ctx: MockContext) => {
        const index = list.findIndex((item) => item.id === ctx.params.id)
        if (index === -1) throw new Error(`未找到记录：${ctx.params.id}`)
        const target = list[index]
        if (opts.onUpdate) {
          opts.onUpdate(target, ctx.body)
        } else {
          Object.assign(target, ctx.body)
        }
        return target
      }
    },
    {
      method: 'DELETE',
      url: `${path}/:id`,
      handler: (ctx: MockContext) => {
        const index = list.findIndex((item) => item.id === ctx.params.id)
        if (index === -1) throw new Error(`未找到记录：${ctx.params.id}`)
        const reason = opts.onDelete?.(list[index])
        if (reason) throw new Error(reason)
        list.splice(index, 1)
        return { id: ctx.params.id }
      }
    },
    {
      method: 'DELETE',
      url: path,
      handler: (ctx: MockContext) => {
        const ids = (ctx.body.ids as string[]) || []
        let removed = 0
        ids.forEach((id) => {
          const index = list.findIndex((item) => item.id === id)
          if (index > -1) {
            list.splice(index, 1)
            removed++
          }
        })
        return { removed }
      }
    }
  ]
}

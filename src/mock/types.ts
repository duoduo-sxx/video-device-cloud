// ============================================================
// Mock 请求上下文与处理器类型
// ============================================================
import type { PageResult } from '@/types/models'

export interface MockContext {
  /** 路径参数，如 /devices/:id -> { id: 'DEV-0001' } */
  params: Record<string, string>
  /** 查询参数 */
  query: Record<string, unknown>
  /** 请求体 */
  body: Record<string, unknown>
}

export interface MockHandler {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  /** 相对路径，不含 /api 前缀，支持 :param */
  url: string
  handler: (ctx: MockContext) => unknown | Promise<unknown>
}

export type { PageResult }

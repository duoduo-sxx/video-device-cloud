// ============================================================
// 技术服务 / 客户与合作方 API
// ============================================================
import { get, post, put, del, getPage } from '../request'
import type {
  Workorder, SlaPolicy, RemoteSession, KnowledgeArticle,
  Customer, ServiceOutlet, Engineer, Device
} from '@/types/models'

export const workorderApi = {
  page: (params?: Record<string, unknown>) => getPage<Workorder>('/workorders', params),
  detail: (id: string) =>
    get<Workorder & { device: Device | undefined; customer: Customer | undefined; relatedKnowledge: KnowledgeArticle[]; timeline: Workorder['logs'] }>(
      `/workorders/${id}`
    ),
  create: (data: Record<string, unknown>) => post<Workorder>('/workorders', data),
  update: (id: string, data: Record<string, unknown>) => put<Workorder>(`/workorders/${id}`, data),
  action: (id: string, action: string, extra?: Record<string, unknown>) => post<Workorder>(`/workorders/${id}/actions`, { action, ...extra }),
  batchAssign: (ids: string[], assigneeId: string, assigneeName: string) =>
    post<{ updated: number }>('/workorders/batch-assign', { ids, assigneeId, assigneeName }),
  batchClose: (ids: string[]) => post<{ updated: number }>('/workorders/batch-close', { ids }),
  statistics: (params?: Record<string, unknown>) => get<Record<string, unknown>>('/workorder/statistics/overview', params),
  trend: (months = 12) => get<{ month: string; total: number; closed: number; overdue: number; avgResolve: number }[]>('/workorder/statistics/trend', { months }),
  overdueTop: () => get<{ id: string; title: string; customerName: string; assigneeName: string; overdueMinutes: number; priority: string }[]>('/workorder/statistics/overdue-top'),
  engineerRanking: () => get<{ name: string; total: number; slaRate: number; avgScore: number }[]>('/workorder/statistics/engineer-ranking'),
  assignees: () => get<{ id: string; name: string; deptName: string }[]>('/workorder/options/assignees')
}

export const slaApi = {
  list: () => get<SlaPolicy[]>('/sla-policies'),
  create: (data: Record<string, unknown>) => post<SlaPolicy>('/sla-policies', data),
  update: (id: string, data: Record<string, unknown>) => put<SlaPolicy>(`/sla-policies/${id}`, data)
}

export const remoteApi = {
  page: (params?: Record<string, unknown>) => getPage<RemoteSession>('/remote-sessions', params),
  create: (data: Record<string, unknown>) => post<RemoteSession>('/remote-sessions', data),
  action: (id: string, action: string, extra?: Record<string, unknown>) => post<RemoteSession>(`/remote-sessions/${id}/actions`, { action, ...extra })
}

export const knowledgeApi = {
  page: (params?: Record<string, unknown>) => getPage<KnowledgeArticle>('/knowledge', params),
  detail: (id: string) => get<KnowledgeArticle & { related: KnowledgeArticle[] }>(`/knowledge/${id}`),
  create: (data: Record<string, unknown>) => post<KnowledgeArticle>('/knowledge', data),
  update: (id: string, data: Record<string, unknown>) => put<KnowledgeArticle>(`/knowledge/${id}`, data),
  remove: (id: string) => del<{ id: string }>(`/knowledge/${id}`),
  like: (id: string) => post<{ likes: number }>(`/knowledge/${id}/like`),
  categories: () => get<{ category: string; value: number }[]>('/knowledge/statistics/categories'),
  hot: () => get<{ id: string; title: string; views: number; likes: number }[]>('/knowledge/statistics/hot')
}

export const customerApi = {
  page: (params?: Record<string, unknown>) => getPage<Customer>('/customers', params),
  detail: (id: string) =>
    get<{
      customer: Customer
      devices: Device[]
      workorders: Workorder[]
      deviceStats: { total: number; online: number; alarm: number }
      orderStats: { total: number; closed: number; overdue: number }
      trend: { month: string; orders: number }[]
    }>(`/customers/${id}/detail`),
  create: (data: Record<string, unknown>) => post<Customer>('/customers', data),
  update: (id: string, data: Record<string, unknown>) => put<Customer>(`/customers/${id}`, data),
  remove: (id: string) => del<{ id: string }>(`/customers/${id}`),
  statistics: () => get<Record<string, unknown>>('/customers/statistics/overview'),
  options: () => get<{ id: string; label: string; level: string; region: string; deviceCount: number }[]>('/customers/options/all')
}

export const outletApi = {
  page: (params?: Record<string, unknown>) => getPage<ServiceOutlet>('/outlets', params),
  create: (data: Record<string, unknown>) => post<ServiceOutlet>('/outlets', data),
  statistics: () => get<Record<string, unknown>>('/outlets/statistics')
}

export const engineerApi = {
  page: (params?: Record<string, unknown>) => getPage<Engineer>('/engineers', params),
  detail: (id: string) =>
    get<{
      engineer: Engineer
      workorders: Workorder[]
      trend: { month: string; orders: number }[]
      stats: { total: number; closed: number; overdue: number; avgScore: number; slaRate: number }
      knowledge: KnowledgeArticle[]
    }>(`/engineers/${id}/detail`),
  create: (data: Record<string, unknown>) => post<Engineer>('/engineers', data),
  update: (id: string, data: Record<string, unknown>) => put<Engineer>(`/engineers/${id}`, data),
  ranking: () => get<{ id: string; name: string; outletName: string; totalOrders: number; slaRate: number; avgScore: number; level: string }[]>('/engineers/statistics/ranking'),
  teamDistribution: () => get<{ level: string; value: number }[]>('/engineers/team-distribution'),
  options: () => get<{ id: string; label: string; level: string }[]>('/engineers/options/all')
}

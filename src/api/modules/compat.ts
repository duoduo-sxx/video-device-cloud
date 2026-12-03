// ============================================================
// 终端 / 兼容性 / 测试 API
// ============================================================
import { get, post, put, del, getPage } from '../request'
import type {
  TerminalType, TerminalModel, OsVersion, CompatibilityRecord,
  TestPlan, TestCase, TestExecution, Defect, TestReport
} from '@/types/models'

export interface MatrixCellDto {
  recordId: string | null
  level: string
  verifiedBy: string
  verifiedAt: string
  defectCount: number
  osVersion: string
  conclusion: string
}

export interface MatrixResult {
  rows: { key: string; model: string; productLineCode: string; firmwareVersion: string; cells: Record<string, MatrixCellDto> }[]
  columns: { key: string; label: string; sub: string; terminalTypeCode: string }[]
  totalRows: number
  totalColumns: number
  legend: { level: string; label: string; color: string }[]
}

export const terminalApi = {
  types: () => get<TerminalType[]>('/terminal-types'),
  createType: (data: Record<string, unknown>) => post<TerminalType>('/terminal-types', data),
  updateType: (id: string, data: Record<string, unknown>) => put<TerminalType>(`/terminal-types/${id}`, data),

  models: (params?: Record<string, unknown>) => getPage<TerminalModel>('/terminal-models', params),
  modelOptions: () => get<{ id: string; label: string; osVersion: string; terminalTypeCode: string; platform: string }[]>('/terminal-models/options/all'),
  brands: () => get<string[]>('/terminal-models/options/brands'),
  createModel: (data: Record<string, unknown>) => post<TerminalModel>('/terminal-models', data),
  updateModel: (id: string, data: Record<string, unknown>) => put<TerminalModel>(`/terminal-models/${id}`, data),
  removeModel: (id: string) => del<{ id: string }>(`/terminal-models/${id}`),
  platformStats: () => get<{ platform: string; value: number }[]>('/terminal-models/statistics/platform'),
  typeStats: () => get<{ name: string; code: string; value: number; share: number }[]>('/terminal-models/statistics/type'),

  osVersions: (params?: Record<string, unknown>) => getPage<OsVersion>('/os-versions', params),
  updateOsVersion: (id: string, data: Record<string, unknown>) => put<OsVersion>(`/os-versions/${id}`, data)
}

export const compatApi = {
  matrix: (params?: Record<string, unknown>) => get<MatrixResult>('/compat/matrix', params),
  coverage: (params?: Record<string, unknown>) => get<Record<string, unknown>>('/compat/coverage', params),
  records: (params?: Record<string, unknown>) => getPage<CompatibilityRecord>('/compatibilities', params),
  detail: (id: string) => get<CompatibilityRecord>(`/compatibilities/${id}`),
  create: (data: Record<string, unknown>) => post<CompatibilityRecord>('/compatibilities', data),
  update: (id: string, data: Record<string, unknown>) => put<CompatibilityRecord>(`/compatibilities/${id}`, data),
  remove: (id: string) => del<{ id: string }>(`/compatibilities/${id}`),
  incompatibleTop: () => get<{ name: string; value: number }[]>('/compat/statistics/incompatible-top'),
  byTerminal: () => get<{ name: string; code: string; total: number; full: number; compatible: number; partial: number; incompatible: number }[]>('/compat/statistics/by-terminal')
}

export const testApi = {
  plans: (params?: Record<string, unknown>) => getPage<TestPlan>('/test-plans', params),
  planDetail: (id: string) => get<TestPlan>(`/test-plans/${id}`),
  planSummary: (id: string) => get<Record<string, unknown>>(`/test-plans/${id}/summary`),
  createPlan: (data: Record<string, unknown>) => post<TestPlan>('/test-plans', data),
  updatePlan: (id: string, data: Record<string, unknown>) => put<TestPlan>(`/test-plans/${id}`, data),
  removePlan: (id: string) => del<{ id: string }>(`/test-plans/${id}`),
  planCases: (id: string, params?: Record<string, unknown>) =>
    getPage<{
      caseId: string; title: string; module: string; priority: string; precondition: string
      steps: { step: string; expect: string }[]; terminalModelId: string; terminalModel: string
      osVersion: string; result: string; duration: number; remark: string; executedAt: string
    }>(`/test-plans/${id}/cases`, params),
  execute: (id: string, items: { caseId: string; terminalModelId: string; result: string; remark: string }[]) =>
    post<{ updated: number; plan: TestPlan }>(`/test-plans/${id}/execute`, { items }),

  cases: (params?: Record<string, unknown>) => getPage<TestCase>('/test-cases', params),
  createCase: (data: Record<string, unknown>) => post<TestCase>('/test-cases', data),
  updateCase: (id: string, data: Record<string, unknown>) => put<TestCase>(`/test-cases/${id}`, data),
  removeCase: (id: string) => del<{ id: string }>(`/test-cases/${id}`),

  executions: (params?: Record<string, unknown>) => getPage<TestExecution>('/test-executions', params),

  defects: (params?: Record<string, unknown>) => getPage<Defect>('/defects', params),
  defectDetail: (id: string) => get<Defect>(`/defects/${id}`),
  createDefect: (data: Record<string, unknown>) => post<Defect>('/defects', data),
  updateDefect: (id: string, data: Record<string, unknown>) => put<Defect>(`/defects/${id}`, data),
  defectAction: (id: string, action: string, extra?: Record<string, unknown>) => post<Defect>(`/defects/${id}/actions`, { action, ...extra }),

  reports: (params?: Record<string, unknown>) => getPage<TestReport>('/test-reports', params),
  reportDetail: (id: string) => get<{ report: TestReport; plan: TestPlan; executions: TestExecution[]; defects: Defect[] }>(`/test-reports/${id}`),
  generateReport: (planId: string) => post<TestReport>(`/test-plans/${planId}/report`),

  statistics: () => get<Record<string, unknown>>('/test/statistics/overview'),
  defectByModule: () => get<{ module: string; value: number }[]>('/test/statistics/defect-by-module'),
  executors: () => get<{ name: string; total: number; passRate: number }[]>('/test/statistics/executors'),
  options: () => get<{ firmwareVersions: string[]; modules: string[] }>('/test-precondition/options')
}

// ============================================================
// 设备资产 / 固件 / OTA API
// ============================================================
import { get, post, put, del, getPage } from '../request'
import type {
  Device, DeviceGroup, DeviceTag, ConfigTemplate, ConfigTask,
  Firmware, OtaTask, UpgradeRecord, PageResult
} from '@/types/models'

export const deviceApi = {
  page: (params?: Record<string, unknown>) => getPage<Device>('/devices', params),
  detail: (id: string) => get<Device>(`/devices/${id}`),
  create: (data: Record<string, unknown>) => post<Device>('/devices', data),
  update: (id: string, data: Record<string, unknown>) => put<Device>(`/devices/${id}`, data),
  remove: (id: string) => del<{ id: string }>(`/devices/${id}`),
  batchRemove: (ids: string[]) => del<{ removed: number }>('/devices', { ids }),
  action: (id: string, action: string, extra?: Record<string, unknown>) => post<{ message: string; acceptedAt: string }>(`/devices/${id}/actions`, { action, ...extra }),
  statistics: (params?: Record<string, unknown>) => get<Record<string, number>>('/devices/statistics/overview', params),
  regionStats: () => get<{ region: string; count: number; online: number; alarm: number }[]>('/devices/statistics/region'),
  uptimeTop: () => get<{ id: string; name: string; model: string; uptimeHours: number }[]>('/devices/statistics/uptime-top'),
  tagDistribution: () => get<{ name: string; value: number; color: string }[]>('/devices/statistics/tag-distribution'),
  monitor: (params?: Record<string, unknown>) => getPage<Device>('/devices/monitor/realtime', params),
  models: () => get<{ model: string; productLineCode: string; count: number }[]>('/devices/options/models'),
  firmwareVersions: (model?: string) => get<string[]>('/devices/options/firmware-versions', { model }),
  terminalOptions: () => get<{ id: string; label: string; platform: string }[]>('/devices/options/terminals')
}

export const deviceGroupApi = {
  list: (productLineCode?: string) => get<DeviceGroup[]>('/device-groups', { productLineCode }),
  create: (data: Record<string, unknown>) => post<DeviceGroup>('/device-groups', data),
  update: (id: string, data: Record<string, unknown>) => put<DeviceGroup>(`/device-groups/${id}`, data),
  remove: (id: string) => del<{ id: string }>(`/device-groups/${id}`)
}

export const deviceTagApi = {
  list: () => get<DeviceTag[]>('/device-tags'),
  create: (data: Record<string, unknown>) => post<DeviceTag>('/device-tags', data),
  remove: (id: string) => del<{ id: string }>(`/device-tags/${id}`),
  setDeviceTags: (deviceId: string, tagIds: string[]) => post<Device>(`/devices/${deviceId}/tags`, { tagIds })
}

export const configApi = {
  templates: () => get<ConfigTemplate[]>('/config-templates'),
  createTemplate: (data: Record<string, unknown>) => post<ConfigTemplate>('/config-templates', data),
  tasks: (params?: Record<string, unknown>) => getPage<ConfigTask>('/config-tasks', params),
  createTask: (data: Record<string, unknown>) => post<ConfigTask>('/config-tasks', data)
}

export const firmwareApi = {
  page: (params?: Record<string, unknown>) => getPage<Firmware>('/firmwares', params),
  detail: (id: string) => get<Firmware>(`/firmwares/${id}`),
  create: (data: Record<string, unknown>) => post<Firmware>('/firmwares', data),
  update: (id: string, data: Record<string, unknown>) => put<Firmware>(`/firmwares/${id}`, data),
  remove: (id: string) => del<{ id: string }>(`/firmwares/${id}`),
  byModel: (model?: string) => get<Partial<Firmware>[]>('/firmwares/options/by-model', { model }),
  compare: (left: string, right: string) => get<Record<string, unknown>>('/firmwares/compare', { left, right }),
  summary: () => get<Record<string, unknown>>('/firmwares/statistics/summary'),
  upgradeTrend: (id: string) => get<{ date: string; success: number; failed: number }[]>(`/firmwares/${id}/upgrade-trend`),
  models: () => get<{ model: string; productLineCode: string }[]>('/firmware/options/models')
}

export const otaApi = {
  page: (params?: Record<string, unknown>) => getPage<OtaTask>('/ota-tasks', params),
  detail: (id: string) => get<OtaTask>(`/ota-tasks/${id}`),
  create: (data: Record<string, unknown>) => post<OtaTask>('/ota-tasks', data),
  action: (id: string, action: string) => post<OtaTask & { actionMessage: string }>(`/ota-tasks/${id}/actions`, { action }),
  progress: (id: string) => get<{ status: string; progress: OtaTask['progress']; successRate: number; failReasonTop: { reason: string; count: number }[] }>(`/ota-tasks/${id}/progress`),
  summary: () => get<Record<string, number>>('/ota-tasks/statistics/summary'),
  previewDevices: (data: Record<string, unknown>) =>
    post<{
      list: {
        id: string; sn: string; name: string; model: string; firmwareVersion: string
        online: boolean; battery: number | null; status: string; region: string
        eligible: boolean; reasons: string[]
      }[]
      total: number
      eligible: number
      online: number
      ineligible: number
    }>('/ota-tasks/preview-devices', data),
  records: (params?: Record<string, unknown>) => getPage<UpgradeRecord>('/upgrade-records', params),
  failReasons: (otaTaskId?: string) => get<{ reason: string; value: number }[]>('/upgrade-records/statistics/fail-reasons', { otaTaskId })
}

export type { PageResult }

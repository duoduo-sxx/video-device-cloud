// ============================================================
// 字典组合式函数：页面统一用字典渲染标签与颜色
// 说明：字典主数据同时内置在 types/enums.ts（作为兜底），
// 接口数据优先，保证页面在字典未加载时也能正常显示。
// ============================================================
import { computed, type Ref } from 'vue'
import { useDictStore } from '@/stores/modules/dict'
import {
  PRODUCT_LINES, DEVICE_STATUS, CONNECT_TYPE, FIRMWARE_TYPE, FIRMWARE_STATUS,
  OTA_STRATEGY, OTA_STATUS, OTA_FAIL_REASON, TERMINAL_TYPES, OS_PLATFORM,
  COMPAT_LEVEL, COMPAT_RECORD_STATUS, PLAN_STATUS, CASE_PRIORITY, CASE_RESULT,
  DEFECT_SEVERITY, DEFECT_STATUS, DEFECT_MODULE, WO_SOURCE, WO_CATEGORY,
  WO_PRIORITY, WO_STATUS, SLA_STATE, WO_LOG_TYPE, CUSTOMER_LEVEL, INDUSTRY,
  ENGINEER_LEVEL, USER_STATUS, DATA_SCOPE, KB_CATEGORY, KB_STATUS,
  REMOTE_SESSION_STATUS, NOTIFICATION_TYPE, NOTIFICATION_LEVEL,
  dictItem, type DictOption
} from '@/types/enums'

export const BUILTIN_DICTS: Record<string, DictOption[]> = {
  product_line: PRODUCT_LINES,
  device_status: DEVICE_STATUS,
  connect_type: CONNECT_TYPE,
  firmware_type: FIRMWARE_TYPE,
  firmware_status: FIRMWARE_STATUS,
  ota_strategy: OTA_STRATEGY,
  ota_status: OTA_STATUS,
  ota_fail_reason: OTA_FAIL_REASON,
  terminal_type: TERMINAL_TYPES,
  os_platform: OS_PLATFORM,
  compat_level: COMPAT_LEVEL,
  compat_record_status: COMPAT_RECORD_STATUS,
  plan_status: PLAN_STATUS,
  case_priority: CASE_PRIORITY,
  case_result: CASE_RESULT,
  defect_severity: DEFECT_SEVERITY,
  defect_status: DEFECT_STATUS,
  defect_module: DEFECT_MODULE,
  wo_source: WO_SOURCE,
  wo_category: WO_CATEGORY,
  wo_priority: WO_PRIORITY,
  wo_status: WO_STATUS,
  sla_state: SLA_STATE,
  wo_log_type: WO_LOG_TYPE,
  customer_level: CUSTOMER_LEVEL,
  industry: INDUSTRY,
  engineer_level: ENGINEER_LEVEL,
  user_status: USER_STATUS,
  data_scope: DATA_SCOPE,
  kb_category: KB_CATEGORY,
  kb_status: KB_STATUS,
  remote_session_status: REMOTE_SESSION_STATUS,
  notification_type: NOTIFICATION_TYPE,
  notification_level: NOTIFICATION_LEVEL
}

/**
 * 使用字典
 * @param code 字典编码，如 'device_status'
 */
export function useDict(code: string) {
  const dictStore = useDictStore()
  const builtin = BUILTIN_DICTS[code] || []

  // 静默加载接口字典（失败时使用内置字典）
  if (!dictStore.cache[code]) {
    dictStore.loadType(code).catch(() => {
      /* 使用内置字典兜底 */
    })
  }

  const options = computed<DictOption[]>(() => dictStore.cache[code] || builtin)

  function label(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '') return '-'
    return options.value.find((d) => d.value === value)?.label || builtin.find((d) => d.value === value)?.label || String(value)
  }

  function color(value: string | number | null | undefined): string {
    const hit = options.value.find((d) => d.value === value) || builtin.find((d) => d.value === value)
    return hit?.color || 'var(--text-secondary)'
  }

  function tagType(value: string | number | null | undefined): 'primary' | 'success' | 'warning' | 'danger' | 'info' {
    const hit = options.value.find((d) => d.value === value) || builtin.find((d) => d.value === value)
    return hit?.type || 'info'
  }

  function item(value: string | number | null | undefined): DictOption | undefined {
    return options.value.find((d) => d.value === value) || dictItem(builtin, value)
  }

  return { options: options as Ref<DictOption[]>, label, color, tagType, item }
}

/** 批量使用字典 */
export function useDicts(codes: string[]): Record<string, ReturnType<typeof useDict>> {
  const result: Record<string, ReturnType<typeof useDict>> = {}
  codes.forEach((c) => {
    result[c] = useDict(c)
  })
  return result
}

export { dictItem }

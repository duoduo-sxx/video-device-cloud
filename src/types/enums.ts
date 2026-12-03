// ============================================================
// 全局枚举与字典（全站唯一来源）
// ============================================================

/** Element Plus Tag 类型 */
export type TagType = 'primary' | 'success' | 'warning' | 'danger' | 'info'

/** 字典项 */
export interface DictOption<T = string> {
  label: string
  value: T
  /** 自定义色值（用于矩阵单元格、图表） */
  color?: string
  /** Element Plus 标签类型 */
  type?: TagType
}

// ---------------- 产品线 ----------------
export const PRODUCT_LINES: DictOption[] = [
  { label: '智能网关', value: 'GW', color: '#2563EB', type: 'primary' },
  { label: '穿戴设备', value: 'WB', color: '#16A34A', type: 'success' },
  { label: '车载终端', value: 'CT', color: '#F59E0B', type: 'warning' },
  { label: '工业采集器', value: 'IC', color: '#8B5CF6', type: 'primary' },
  { label: '边缘计算盒子', value: 'EL', color: '#0EA5E9', type: 'primary' },
  { label: '智能门锁', value: 'SL', color: '#14B8A6', type: 'success' }
]

// ---------------- 设备 ----------------
export const DEVICE_STATUS: DictOption[] = [
  { label: '在线', value: 'ONLINE', color: '#16A34A', type: 'success' },
  { label: '离线', value: 'OFFLINE', color: '#DC2626', type: 'danger' },
  { label: '告警', value: 'ALARM', color: '#F59E0B', type: 'warning' },
  { label: '休眠', value: 'SLEEP', color: '#64748B', type: 'info' },
  { label: '待激活', value: 'PENDING_ACTIVATE', color: '#2563EB', type: 'primary' },
  { label: '已停用', value: 'DISABLED', color: '#94A3B8', type: 'info' }
]

export const CONNECT_TYPE: DictOption[] = [
  { label: 'Wi-Fi', value: 'WIFI' },
  { label: '以太网', value: 'ETHERNET' },
  { label: '4G', value: '4G' },
  { label: '5G', value: '5G' },
  { label: 'NB-IoT', value: 'NB_IOT' },
  { label: '蓝牙', value: 'BLUETOOTH' },
  { label: 'Zigbee', value: 'ZIGBEE' },
  { label: 'LoRa', value: 'LORA' }
]

// ---------------- 固件 ----------------
export const FIRMWARE_TYPE: DictOption[] = [
  { label: '正式版', value: 'RELEASE', color: '#16A34A', type: 'success' },
  { label: '灰度版', value: 'GRAY', color: '#0EA5E9', type: 'primary' },
  { label: '内测版', value: 'BETA', color: '#F59E0B', type: 'warning' },
  { label: '热修复', value: 'HOTFIX', color: '#DC2626', type: 'danger' }
]

export const FIRMWARE_STATUS: DictOption[] = [
  { label: '草稿', value: 'DRAFT', type: 'info' },
  { label: '已发布', value: 'PUBLISHED', color: '#16A34A', type: 'success' },
  { label: '灰度中', value: 'GRAYING', color: '#0EA5E9', type: 'primary' },
  { label: '已下架', value: 'OFFLINE', type: 'info' },
  { label: '已废弃', value: 'DEPRECATED', color: '#94A3B8', type: 'info' }
]

// ---------------- OTA ----------------
export const OTA_STRATEGY: DictOption[] = [
  { label: '立即升级', value: 'IMMEDIATE', type: 'primary' },
  { label: '定时升级', value: 'SCHEDULED', type: 'warning' },
  { label: '灰度分批', value: 'GRAY', type: 'success' }
]

export const OTA_STATUS: DictOption[] = [
  { label: '待执行', value: 'PENDING', type: 'info' },
  { label: '进行中', value: 'RUNNING', color: '#0EA5E9', type: 'primary' },
  { label: '已暂停', value: 'PAUSED', color: '#F59E0B', type: 'warning' },
  { label: '已完成', value: 'SUCCESS', color: '#16A34A', type: 'success' },
  { label: '部分失败', value: 'PARTIAL_FAILED', color: '#F59E0B', type: 'warning' },
  { label: '已终止', value: 'TERMINATED', color: '#DC2626', type: 'danger' }
]

export const OTA_FAIL_REASON: DictOption[] = [
  { label: '网络超时', value: 'NETWORK_TIMEOUT' },
  { label: '电量不足', value: 'LOW_BATTERY' },
  { label: '存储空间不足', value: 'SPACE_INSUFFICIENT' },
  { label: '签名校验失败', value: 'SIGNATURE_INVALID' },
  { label: '版本不匹配', value: 'VERSION_MISMATCH' },
  { label: '设备忙', value: 'DEVICE_BUSY' },
  { label: '设备断电', value: 'POWER_OFF' },
  { label: '未知原因', value: 'UNKNOWN' }
]

// ---------------- 终端与兼容性 ----------------
export const TERMINAL_TYPES: DictOption[] = [
  { label: '手机端', value: 'MOBILE' },
  { label: '平板端', value: 'TABLET' },
  { label: 'Web 端', value: 'WEB' },
  { label: '小程序端', value: 'MINIAPP' },
  { label: '车机端', value: 'CAR' },
  { label: 'TV 端', value: 'TV' },
  { label: '智能音箱', value: 'SPEAKER' },
  { label: '智能手表', value: 'WATCH' }
]

export const OS_PLATFORM: DictOption[] = [
  { label: 'Android', value: 'ANDROID', color: '#16A34A' },
  { label: 'iOS', value: 'IOS', color: '#334155' },
  { label: 'HarmonyOS', value: 'HARMONYOS', color: '#2563EB' },
  { label: 'Windows', value: 'WINDOWS', color: '#0EA5E9' },
  { label: 'macOS', value: 'MACOS', color: '#64748B' },
  { label: 'Linux', value: 'LINUX', color: '#F59E0B' },
  { label: 'RTOS', value: 'RTOS', color: '#8B5CF6' }
]

/** 兼容等级 —— 矩阵着色核心 */
export const COMPAT_LEVEL: DictOption[] = [
  { label: '完全兼容', value: 'FULL', color: '#16A34A', type: 'success' },
  { label: '兼容', value: 'COMPATIBLE', color: '#2563EB', type: 'primary' },
  { label: '部分兼容', value: 'PARTIAL', color: '#F59E0B', type: 'warning' },
  { label: '不兼容', value: 'INCOMPATIBLE', color: '#DC2626', type: 'danger' },
  { label: '待测', value: 'UNTESTED', color: '#94A3B8', type: 'info' },
  { label: '不适用', value: 'NOT_APPLICABLE', color: '#CBD5E1', type: 'info' }
]

export const COMPAT_RECORD_STATUS: DictOption[] = [
  { label: '草稿', value: 'DRAFT', type: 'info' },
  { label: '待审核', value: 'PENDING_REVIEW', type: 'warning' },
  { label: '已通过', value: 'APPROVED', type: 'success' }
]

export const CPU_ARCH: DictOption[] = [
  { label: 'arm64-v8a', value: 'arm64-v8a' },
  { label: 'armeabi-v7a', value: 'armeabi-v7a' },
  { label: 'x86_64', value: 'x86_64' },
  { label: 'RISC-V', value: 'RISC-V' }
]

// ---------------- 测试 ----------------
export const PLAN_STATUS: DictOption[] = [
  { label: '草稿', value: 'DRAFT', type: 'info' },
  { label: '进行中', value: 'RUNNING', color: '#0EA5E9', type: 'primary' },
  { label: '已完成', value: 'COMPLETED', color: '#16A34A', type: 'success' },
  { label: '已阻塞', value: 'BLOCKED', color: '#DC2626', type: 'danger' },
  { label: '已归档', value: 'ARCHIVED', type: 'info' }
]

export const CASE_PRIORITY: DictOption[] = [
  { label: 'P0', value: 'P0', color: '#DC2626', type: 'danger' },
  { label: 'P1', value: 'P1', color: '#F59E0B', type: 'warning' },
  { label: 'P2', value: 'P2', color: '#2563EB', type: 'primary' },
  { label: 'P3', value: 'P3', color: '#64748B', type: 'info' }
]

export const CASE_RESULT: DictOption[] = [
  { label: '通过', value: 'PASS', color: '#16A34A', type: 'success' },
  { label: '失败', value: 'FAIL', color: '#DC2626', type: 'danger' },
  { label: '阻塞', value: 'BLOCKED', color: '#F59E0B', type: 'warning' },
  { label: '跳过', value: 'SKIPPED', color: '#64748B', type: 'info' },
  { label: '未执行', value: 'NOT_RUN', color: '#94A3B8', type: 'info' }
]

export const DEFECT_SEVERITY: DictOption[] = [
  { label: '致命', value: 'FATAL', color: '#991B1B', type: 'danger' },
  { label: '严重', value: 'CRITICAL', color: '#DC2626', type: 'danger' },
  { label: '一般', value: 'MAJOR', color: '#F59E0B', type: 'warning' },
  { label: '轻微', value: 'MINOR', color: '#64748B', type: 'info' }
]

export const DEFECT_STATUS: DictOption[] = [
  { label: '新建', value: 'NEW', color: '#DC2626', type: 'danger' },
  { label: '已确认', value: 'CONFIRMED', color: '#F59E0B', type: 'warning' },
  { label: '修复中', value: 'FIXING', color: '#0EA5E9', type: 'primary' },
  { label: '待验证', value: 'TO_VERIFY', color: '#8B5CF6', type: 'primary' },
  { label: '已关闭', value: 'CLOSED', color: '#16A34A', type: 'success' },
  { label: '重开', value: 'REOPENED', color: '#DC2626', type: 'danger' }
]

export const DEFECT_MODULE: DictOption[] = [
  { label: '设备绑定', value: '设备绑定' },
  { label: '数据同步', value: '数据同步' },
  { label: '固件升级', value: '固件升级' },
  { label: '远程控制', value: '远程控制' },
  { label: '登录鉴权', value: '登录鉴权' },
  { label: '消息推送', value: '消息推送' },
  { label: '界面显示', value: '界面显示' },
  { label: '蓝牙连接', value: '蓝牙连接' },
  { label: '网络通信', value: '网络通信' },
  { label: '性能表现', value: '性能表现' }
]

// ---------------- 工单与服务 ----------------
export const WO_SOURCE: DictOption[] = [
  { label: '客户报障', value: 'CUSTOMER', type: 'primary' },
  { label: '内部发起', value: 'INTERNAL', type: 'info' },
  { label: '监控自动', value: 'MONITOR_AUTO', type: 'warning' }
]

export const WO_CATEGORY: DictOption[] = [
  { label: '故障报修', value: 'FAULT', type: 'danger' },
  { label: '技术咨询', value: 'CONSULT', type: 'primary' },
  { label: '安装调试', value: 'INSTALL', type: 'success' },
  { label: '巡检维护', value: 'MAINTENANCE', type: 'warning' },
  { label: '投诉建议', value: 'COMPLAINT', type: 'warning' },
  { label: '备件申请', value: 'SPARE_PART', type: 'info' }
]

export const WO_PRIORITY: DictOption[] = [
  { label: '紧急', value: 'URGENT', color: '#DC2626', type: 'danger' },
  { label: '高', value: 'HIGH', color: '#F59E0B', type: 'warning' },
  { label: '中', value: 'MEDIUM', color: '#2563EB', type: 'primary' },
  { label: '低', value: 'LOW', color: '#64748B', type: 'info' }
]

export const WO_STATUS: DictOption[] = [
  { label: '待受理', value: 'PENDING', color: '#F59E0B', type: 'warning' },
  { label: '已受理', value: 'ACCEPTED', color: '#2563EB', type: 'primary' },
  { label: '处理中', value: 'PROCESSING', color: '#0EA5E9', type: 'primary' },
  { label: '待客户确认', value: 'WAIT_CONFIRM', color: '#F59E0B', type: 'warning' },
  { label: '已关闭', value: 'CLOSED', color: '#16A34A', type: 'success' },
  { label: '挂起', value: 'SUSPENDED', color: '#64748B', type: 'info' }
]

export const SLA_STATE: DictOption[] = [
  { label: '正常', value: 'NORMAL', color: '#16A34A', type: 'success' },
  { label: '即将超时', value: 'WARNING', color: '#F59E0B', type: 'warning' },
  { label: '已超时', value: 'OVERDUE', color: '#DC2626', type: 'danger' }
]

export const WO_LOG_TYPE: DictOption[] = [
  { label: '系统事件', value: 'SYSTEM', color: '#94A3B8' },
  { label: '回复客户', value: 'REPLY', color: '#2563EB' },
  { label: '指派', value: 'ASSIGN', color: '#8B5CF6' },
  { label: '状态变更', value: 'STATUS_CHANGE', color: '#0EA5E9' },
  { label: '内部备注', value: 'INTERNAL_NOTE', color: '#F59E0B' }
]

export const REMOTE_SESSION_STATUS: DictOption[] = [
  { label: '请求中', value: 'REQUESTING', type: 'info' },
  { label: '连接中', value: 'CONNECTING', type: 'warning' },
  { label: '进行中', value: 'ONGOING', type: 'primary' },
  { label: '已结束', value: 'ENDED', type: 'success' }
]

export const KB_CATEGORY: DictOption[] = [
  { label: '故障排查', value: '故障排查' },
  { label: '安装配置', value: '安装配置' },
  { label: '固件升级', value: '固件升级' },
  { label: '兼容性说明', value: '兼容性说明' },
  { label: '常见问题', value: '常见问题' },
  { label: '操作手册', value: '操作手册' }
]

export const KB_STATUS: DictOption[] = [
  { label: '草稿', value: 'DRAFT', type: 'info' },
  { label: '已发布', value: 'PUBLISHED', type: 'success' },
  { label: '已下架', value: 'OFFLINE', type: 'info' }
]

// ---------------- 客户与合作方 ----------------
export const CUSTOMER_LEVEL: DictOption[] = [
  { label: 'S 级（战略）', value: 'S', color: '#DC2626', type: 'danger' },
  { label: 'A 级（重点）', value: 'A', color: '#F59E0B', type: 'warning' },
  { label: 'B 级（普通）', value: 'B', color: '#2563EB', type: 'primary' },
  { label: 'C 级（小型）', value: 'C', color: '#64748B', type: 'info' }
]

export const INDUSTRY: DictOption[] = [
  { label: '智慧城市', value: '智慧城市' },
  { label: '工业制造', value: '工业制造' },
  { label: '智能家居', value: '智能家居' },
  { label: '能源电力', value: '能源电力' },
  { label: '地产物业', value: '地产物业' },
  { label: '交通运输', value: '交通运输' },
  { label: '医疗健康', value: '医疗健康' },
  { label: '教育科研', value: '教育科研' }
]

export const ENGINEER_LEVEL: DictOption[] = [
  { label: '初级工程师', value: 'JUNIOR', type: 'info' },
  { label: '中级工程师', value: 'INTERMEDIATE', type: 'primary' },
  { label: '高级工程师', value: 'SENIOR', type: 'warning' },
  { label: '专家', value: 'EXPERT', type: 'danger' }
]

// ---------------- 系统 ----------------
export const USER_STATUS: DictOption[] = [
  { label: '正常', value: 'ACTIVE', color: '#16A34A', type: 'success' },
  { label: '停用', value: 'DISABLED', color: '#64748B', type: 'info' },
  { label: '锁定', value: 'LOCKED', color: '#DC2626', type: 'danger' }
]

export const ROLE_CODES: DictOption[] = [
  { label: '超级管理员', value: 'SUPER_ADMIN' },
  { label: '系统管理员', value: 'SYS_ADMIN' },
  { label: '兼容性测试工程师', value: 'TEST_ENGINEER' },
  { label: '固件研发工程师', value: 'FIRMWARE_ENGINEER' },
  { label: '技术支持工程师', value: 'SUPPORT_ENGINEER' },
  { label: '服务台坐席', value: 'SERVICE_DESK' },
  { label: '现场服务工程师', value: 'FIELD_ENGINEER' },
  { label: '产品运营', value: 'OPERATOR' },
  { label: '客户', value: 'CUSTOMER' }
]

export const DATA_SCOPE: DictOption[] = [
  { label: '全部数据', value: 'ALL' },
  { label: '本部门及下级', value: 'DEPT_AND_CHILD' },
  { label: '本部门', value: 'DEPT' },
  { label: '仅本人', value: 'SELF' },
  { label: '自定义指定', value: 'CUSTOM' }
]

export const NOTIFICATION_TYPE: DictOption[] = [
  { label: '系统通知', value: 'SYSTEM', type: 'info' },
  { label: '任务提醒', value: 'TASK', type: 'primary' },
  { label: '告警通知', value: 'ALARM', type: 'danger' },
  { label: '工单通知', value: 'WORKORDER', type: 'warning' },
  { label: 'OTA 通知', value: 'OTA', type: 'success' }
]

export const NOTIFICATION_LEVEL: DictOption[] = [
  { label: '提示', value: 'INFO', color: '#2563EB' },
  { label: '警告', value: 'WARNING', color: '#F59E0B' },
  { label: '错误', value: 'ERROR', color: '#DC2626' }
]

// ---------------- 通用工具函数 ----------------
/** 根据字典与值取标签 */
export function dictLabel(dict: DictOption[], value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '-'
  const hit = dict.find((d) => d.value === value)
  return hit ? hit.label : String(value)
}

/** 根据字典与值取颜色 */
export function dictColor(dict: DictOption[], value: string | number | undefined | null): string {
  const hit = dict.find((d) => d.value === value)
  return hit?.color || 'var(--text-secondary)'
}

/** 根据字典与值取 Tag 类型 */
export function dictType(dict: DictOption[], value: string | number | undefined | null): TagType {
  const hit = dict.find((d) => d.value === value)
  return hit?.type || 'info'
}

/** 根据值反查字典项 */
export function dictItem(dict: DictOption[], value: string | number | undefined | null): DictOption | undefined {
  return dict.find((d) => d.value === value)
}

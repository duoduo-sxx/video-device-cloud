// ============================================================
// 系统数据：数据字典 / 操作日志 / 登录日志 / 站内消息
// 依赖：base.ts, device.ts
// ============================================================
import {
  randInt, pick, chance, pickWeighted, randomDatetimeWithin, randomIp, fmt, seq
} from '../random'
import { users, ACTIVE_USERS, userNameById, terminalTypes } from './base'
import { devices } from './device'
import type { DictTypeModel, DictItemModel, OperationLog, LoginLog, Notification } from '@/types/models'
import {
  PRODUCT_LINES, DEVICE_STATUS, CONNECT_TYPE, FIRMWARE_TYPE, FIRMWARE_STATUS,
  OTA_STRATEGY, OTA_STATUS, OTA_FAIL_REASON, TERMINAL_TYPES, OS_PLATFORM,
  COMPAT_LEVEL, PLAN_STATUS, CASE_PRIORITY, CASE_RESULT, DEFECT_SEVERITY,
  DEFECT_STATUS, DEFECT_MODULE, WO_SOURCE, WO_CATEGORY, WO_PRIORITY, WO_STATUS,
  SLA_STATE, CUSTOMER_LEVEL, INDUSTRY, ENGINEER_LEVEL, USER_STATUS, DATA_SCOPE
} from '@/types/enums'

const DICT_SOURCE: { code: string; name: string; remark: string; items: { label: string; value: string; color?: string }[] }[] = [
  { code: 'product_line', name: '产品线', remark: '硬件产品线分类', items: PRODUCT_LINES.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'device_status', name: '设备状态', remark: '设备在线状态枚举', items: DEVICE_STATUS.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'connect_type', name: '连接方式', remark: '设备网络连接方式', items: CONNECT_TYPE.map((i) => ({ label: i.label, value: i.value })) },
  { code: 'firmware_type', name: '固件类型', remark: '固件发布类型', items: FIRMWARE_TYPE.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'firmware_status', name: '固件状态', remark: '固件生命周期状态', items: FIRMWARE_STATUS.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'ota_strategy', name: 'OTA 升级策略', remark: 'OTA 任务升级方式', items: OTA_STRATEGY.map((i) => ({ label: i.label, value: i.value })) },
  { code: 'ota_status', name: 'OTA 任务状态', remark: 'OTA 任务状态枚举', items: OTA_STATUS.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'ota_fail_reason', name: 'OTA 失败原因', remark: '升级失败原因枚举', items: OTA_FAIL_REASON.map((i) => ({ label: i.label, value: i.value })) },
  { code: 'terminal_type', name: '终端类型', remark: '终端形态分类', items: TERMINAL_TYPES.map((i) => ({ label: i.label, value: i.value })) },
  { code: 'os_platform', name: '操作系统平台', remark: '终端操作系统平台', items: OS_PLATFORM.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'compat_level', name: '兼容等级', remark: '兼容性矩阵着色依据', items: COMPAT_LEVEL.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'plan_status', name: '测试计划状态', remark: '测试计划状态枚举', items: PLAN_STATUS.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'case_priority', name: '用例优先级', remark: '测试用例优先级', items: CASE_PRIORITY.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'case_result', name: '用例执行结果', remark: '用例执行结果枚举', items: CASE_RESULT.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'defect_severity', name: '缺陷严重级别', remark: '缺陷严重程度', items: DEFECT_SEVERITY.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'defect_status', name: '缺陷状态', remark: '缺陷生命周期状态', items: DEFECT_STATUS.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'defect_module', name: '缺陷所属模块', remark: '缺陷归类模块', items: DEFECT_MODULE.map((i) => ({ label: i.label, value: i.value })) },
  { code: 'wo_source', name: '工单来源', remark: '工单创建来源', items: WO_SOURCE.map((i) => ({ label: i.label, value: i.value })) },
  { code: 'wo_category', name: '工单类别', remark: '工单业务类别', items: WO_CATEGORY.map((i) => ({ label: i.label, value: i.value })) },
  { code: 'wo_priority', name: '工单优先级', remark: '工单紧急程度', items: WO_PRIORITY.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'wo_status', name: '工单状态', remark: '工单流转状态', items: WO_STATUS.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'sla_state', name: 'SLA 状态', remark: 'SLA 达成状态', items: SLA_STATE.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'customer_level', name: '客户等级', remark: '客户分级', items: CUSTOMER_LEVEL.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'industry', name: '所属行业', remark: '客户所属行业', items: INDUSTRY.map((i) => ({ label: i.label, value: i.value })) },
  { code: 'engineer_level', name: '工程师等级', remark: '服务工程师等级', items: ENGINEER_LEVEL.map((i) => ({ label: i.label, value: i.value })) },
  { code: 'user_status', name: '用户状态', remark: '系统用户状态', items: USER_STATUS.map((i) => ({ label: i.label, value: i.value, color: i.color })) },
  { code: 'data_scope', name: '数据权限范围', remark: '角色数据可见范围', items: DATA_SCOPE.map((i) => ({ label: i.label, value: i.value })) }
]

export const dictTypes: DictTypeModel[] = DICT_SOURCE.map((d, i) => ({
  id: `DT-${seq(i + 1, 3)}`,
  code: d.code,
  name: d.name,
  itemCount: d.items.length,
  remark: d.remark,
  status: 'ACTIVE'
}))

export const dictItems: DictItemModel[] = []
let diIdx = 0
DICT_SOURCE.forEach((d) => {
  d.items.forEach((item, idx) => {
    diIdx++
    dictItems.push({
      id: `DI-${seq(diIdx, 4)}`,
      dictTypeCode: d.code,
      label: item.label,
      value: item.value,
      color: item.color || '',
      sort: idx + 1,
      status: 'ACTIVE',
      isDefault: idx === 0
    })
  })
})

// ---------------- 操作日志 ----------------
const MODULES = [
  { name: '设备管理', actions: ['新增设备', '编辑设备', '删除设备', '导出设备列表', '远程重启设备', '下发配置'] },
  { name: '固件管理', actions: ['新增固件版本', '编辑固件版本', '下架固件', '发布固件'] },
  { name: 'OTA 管理', actions: ['创建 OTA 任务', '暂停任务', '终止任务', '重试失败设备'] },
  { name: '兼容性管理', actions: ['新增兼容性记录', '编辑兼容性记录', '审核兼容性记录', '导出兼容性矩阵'] },
  { name: '测试管理', actions: ['新建测试计划', '编辑用例', '提交执行结果', '提交缺陷', '生成测试报告'] },
  { name: '工单管理', actions: ['创建工单', '派单', '回复工单', '关闭工单', '挂起工单'] },
  { name: '知识库', actions: ['发布文章', '编辑文章', '下架文章'] },
  { name: '系统管理', actions: ['新增用户', '编辑角色权限', '修改字典', '修改系统设置'] }
]

export const operationLogs: OperationLog[] = Array.from({ length: 600 }, (_, i) => {
  const mod = pick(MODULES)
  const action = pick(mod.actions)
  const user = pick(ACTIVE_USERS)
  const created = randomDatetimeWithin(12)
  const fail = chance(0.06)
  return {
    id: `OL-${seq(i + 1, 5)}`,
    operatorId: user.id,
    operatorName: user.name,
    module: mod.name,
    action,
    method: pickWeighted(['GET', 'POST', 'PUT', 'DELETE'], [30, 40, 20, 10]),
    url: `/api/${pick(['devices', 'firmwares', 'ota-tasks', 'compatibilities', 'test-plans', 'workorders', 'users'])}`,
    params: JSON.stringify({ id: `${pick(['DEV', 'FW', 'OTA', 'WO'])}-${seq(randInt(1, 500), 4)}` }),
    result: fail ? 'FAIL' : 'SUCCESS',
    duration: randInt(18, 2400),
    ip: randomIp(),
    location: '江苏省苏州市',
    createdAt: fmt(created)
  }
})

// ---------------- 登录日志 ----------------
export const loginLogs: LoginLog[] = Array.from({ length: 300 }, (_, i) => {
  const user = pick(users)
  const created = randomDatetimeWithin(12)
  const fail = chance(0.1)
  return {
    id: `LL-${seq(i + 1, 5)}`,
    username: user.username,
    ip: randomIp(),
    location: pick(['江苏省苏州市', '广东省深圳市', '北京市', '上海市', '浙江省杭州市', '四川省成都市']),
    browser: pick(['Chrome 128', 'Edge 128', 'Firefox 129', 'Safari 17']),
    os: pick(['Windows 11', 'Windows 10', 'macOS 14', 'macOS 15', 'Ubuntu 22.04']),
    result: fail ? 'FAIL' : 'SUCCESS',
    message: fail ? pick(['密码错误', '账号已停用', '验证码错误']) : '登录成功',
    createdAt: fmt(created)
  }
})

// ---------------- 站内消息 ----------------
const NOTI_SEED = [
  { type: 'ALARM', level: 'ERROR', title: '设备离线告警', content: '{n} 台 {model} 设备已离线超过 30 分钟，请及时处理。' },
  { type: 'OTA', level: 'WARNING', title: 'OTA 任务失败率超阈值', content: '任务 {id} 失败率已达 {p}%，已自动暂停，请检查后决定是否继续。' },
  { type: 'WORKORDER', level: 'WARNING', title: '工单 SLA 即将超时', content: '工单 {wo} 距离解决时限不足 20%，请尽快跟进。' },
  { type: 'TASK', level: 'INFO', title: '测试计划待执行', content: '测试计划 {tp} 已排期，请按计划执行用例。' },
  { type: 'WORKORDER', level: 'INFO', title: '工单已指派给你', content: '工单 {wo} 已指派给你处理，请及时受理。' },
  { type: 'SYSTEM', level: 'INFO', title: '系统维护通知', content: '系统将于本周六 02:00-04:00 进行版本升级，期间可能短暂不可用。' },
  { type: 'OTA', level: 'INFO', title: 'OTA 任务已完成', content: '任务 {id} 已全部升级完成，成功率 {p}%。' },
  { type: 'ALARM', level: 'WARNING', title: '兼容性异常告警', content: '检测到 {model} 在 {os} 上的兼容性结论由「完全兼容」变更为「部分兼容」。' },
  { type: 'ALARM', level: 'ERROR', title: '设备电量告警', content: '{n} 台穿戴设备电量低于 15%，建议安排现场更换。' },
  { type: 'TASK', level: 'INFO', title: '固件发布待审批', content: '固件 {fw} 已提交发布申请，等待你的审批。' }
]

export const notifications: Notification[] = Array.from({ length: 60 }, (_, i) => {
  const seed = NOTI_SEED[i % NOTI_SEED.length]
  const created = randomDatetimeWithin(3)
  const receiver = pick(ACTIVE_USERS)
  const dev = devices[randInt(0, devices.length - 1)]
  return {
    id: `NT-${seq(i + 1, 4)}`,
    title: seed.title,
    type: seed.type,
    level: seed.level,
    content: seed.content
      .replace('{n}', String(randInt(2, 80)))
      .replace('{model}', dev.model)
      .replace('{p}', String(randInt(6, 24)))
      .replace('{id}', `OTA-2026${seq(randInt(1, 999), 3)}`)
      .replace('{wo}', `WO-2026${seq(randInt(1, 9999), 4)}`)
      .replace('{tp}', `TP-2026-${seq(randInt(1, 38), 4)}`)
      .replace('{fw}', `v${randInt(1, 3)}.${randInt(0, 9)}.${randInt(0, 9)}`)
      .replace('{os}', pick(['Android 14', 'iOS 17.5', 'HarmonyOS 4.2'])),
    bizId: dev.id,
    bizType: seed.type,
    read: chance(0.55),
    receiverId: receiver.id,
    createdAt: fmt(created)
  }
})

export { terminalTypes, userNameById }

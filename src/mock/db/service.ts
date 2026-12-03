// ============================================================
// 技术服务：SLA 策略 / 工单 / 处理记录 / 远程会话 / 知识库
// 依赖：base.ts, device.ts
// ============================================================
import {
  randInt, randFloat, rand, pick, pickMany, chance, pickWeighted, chineseName,
  randomDatetimeWithin, fmt, seq, phoneNumber
} from '../random'
import { customers, engineers, users, ACTIVE_USERS, userNameById } from './base'
import { devices } from './device'
import type { SlaPolicy, Workorder, WorkorderLog, RemoteSession, KnowledgeArticle, Attachment } from '@/types/models'

// ---------------- SLA 策略 ----------------
const SLA_MATRIX: { level: string; priority: string; response: number; resolve: number }[] = [
  { level: 'S', priority: 'URGENT', response: 15, resolve: 240 },
  { level: 'S', priority: 'HIGH', response: 30, resolve: 480 },
  { level: 'S', priority: 'MEDIUM', response: 60, resolve: 1440 },
  { level: 'A', priority: 'URGENT', response: 30, resolve: 360 },
  { level: 'A', priority: 'HIGH', response: 60, resolve: 720 },
  { level: 'A', priority: 'MEDIUM', response: 120, resolve: 1440 },
  { level: 'B', priority: 'URGENT', response: 60, resolve: 480 },
  { level: 'B', priority: 'HIGH', response: 120, resolve: 1440 },
  { level: 'B', priority: 'MEDIUM', response: 240, resolve: 2880 },
  { level: 'C', priority: 'HIGH', response: 240, resolve: 2880 },
  { level: 'C', priority: 'MEDIUM', response: 480, resolve: 4320 },
  { level: 'C', priority: 'LOW', response: 480, resolve: 5760 }
]

export const slaPolicies: SlaPolicy[] = SLA_MATRIX.map((m, i) => ({
  id: `SLA-${seq(i + 1, 3)}`,
  name: `${m.level} 级客户 - ${m.priority} 优先级 SLA`,
  customerLevel: m.level,
  priority: m.priority,
  responseMinutes: m.response,
  resolveMinutes: m.resolve,
  businessHoursOnly: m.level === 'C',
  enabled: true
}))

export function findSla(level: string, priority: string): SlaPolicy {
  return (
    slaPolicies.find((s) => s.customerLevel === level && s.priority === priority) ||
    slaPolicies.find((s) => s.customerLevel === level) ||
    slaPolicies[0]
  )
}

/** 把时间限制在 [after+1min, now) 区间内，避免处理记录出现在"未来"或早于创建时间 */
function clampPast(d: Date, after?: Date): Date {
  const now = Date.now()
  if (d.getTime() < now) return d
  const low = after ? after.getTime() + 60000 : 0
  const high = now - 60000
  if (low >= high) return new Date(high)
  return new Date(low + Math.floor(rand() * (high - low)))
}

// ---------------- 工单 ----------------
const WO_TITLES: Record<string, string[]> = {
  FAULT: [
    '{model} 批量离线，客户现场无法恢复',
    '{model} 固件升级后数据上报异常',
    '{model} 频繁重启，平均每 2 小时一次',
    '{model} 设备无法被平台识别，指示灯异常',
    '{model} 蓝牙连接不稳定，反复断开重连'
  ],
  CONSULT: [
    '咨询 {model} 与新终端 App 的兼容性支持情况',
    '咨询固件灰度升级的适用范围与回滚方式',
    '咨询设备批量接入的并发上限',
    '咨询如何导出设备历史运行数据'
  ],
  INSTALL: [
    '{model} 现场安装调试支持申请',
    '新增 {model} 设备上线配置协助',
    '客户机房改造后 {model} 重新部署支持'
  ],
  MAINTENANCE: [
    '{model} 年度巡检计划申请',
    '季度例行巡检发现问题需跟进',
    '{model} 现场除尘与固件合规检查'
  ],
  COMPLAINT: [
    '对工单处理时效不满意，要求升级处理',
    '多次报修同一问题未彻底解决',
    '服务响应速度与合同承诺不符'
  ],
  SPARE_PART: [
    '{model} 电源适配器备件申请',
    '{model} 天线模块损坏需更换',
    '备件到货延迟，申请临时借用设备'
  ]
}

const WO_DESC_TEMPLATES = [
  '今日 {time} 起客户现场出现该问题，影响范围约 {n} 台设备。客户已尝试断电重启，问题短暂缓解后再次出现，目前业务受到明显影响，希望尽快安排处理。',
  '客户在使用过程中发现该现象，复现概率约 {p}%。已提供现场照片与设备日志，需要技术支持协助定位根因。',
  '该问题在 {os} 终端上必现，其他终端未发现。客户要求给出临时规避方案与修复时间点。'
]

const STATUS_WEIGHTS = [12, 10, 22, 12, 38, 6]
const STATUS_LIST = ['PENDING', 'ACCEPTED', 'PROCESSING', 'WAIT_CONFIRM', 'CLOSED', 'SUSPENDED']

const REPLIES = [
  '已远程查看设备日志，发现 DHCP 租约冲突，正在与客户网管确认 VLAN 配置。',
  '初步判断为固件版本与终端协议栈兼容性问题，已提交研发侧跟进，预计 2 个工作日内给出方案。',
  '已指导现场重启设备并重新下发配置，设备已恢复在线，持续观察 24 小时。',
  '该问题需更换硬件模块，已申请备件并安排工程师上门，预计明日 14:00 前到达现场。',
  '已提供临时规避方案：将上报间隔调整为 60 秒可显著降低异常概率。',
  '经与客户确认，现场网络存在频繁抖动，建议先由客户网管排查汇聚交换机。'
]

const INTERNAL_NOTES = [
  '内部备注：该客户为 S 级战略客户，优先处理，必要时协调研发远程支持。',
  '内部备注：同类问题本月已出现 3 次，建议推动固件侧根因修复。',
  '内部备注：客户情绪较激动，沟通时注意安抚，先给临时方案。',
  '内部备注：备件库存不足，需与供应链确认到货时间。'
]

export const workorders: Workorder[] = []
export const workorderLogs: WorkorderLog[] = []

Array.from({ length: 340 }).forEach((_, i) => {
  const category = pickWeighted(Object.keys(WO_TITLES), [58, 16, 10, 8, 4, 4])
  const customer = customers[randInt(0, customers.length - 1)]
  const custDevices = devices.filter((d) => d.customerId === customer.id)
  const device = custDevices.length ? pick(custDevices) : devices[randInt(0, devices.length - 1)]
  const priority = pickWeighted(['URGENT', 'HIGH', 'MEDIUM', 'LOW'], [8, 22, 48, 22])
  const status = pickWeighted(STATUS_LIST, STATUS_WEIGHTS)
  const sla = findSla(customer.level, priority)

  const isResponded = status !== 'PENDING'
  const isResolved = ['WAIT_CONFIRM', 'CLOSED'].includes(status)
  const isClosed = status === 'CLOSED'

  // 先决定该工单的 SLA 达成情况，再倒推时间轴，避免"状态与时间各自随机"导致超时率失真
  // 整体超时率约 12%：已完结工单看响应/解决是否越界，在处理工单看是否已挂起超期
  const respondBreach = isResponded && chance(0.05)
  const resolveBreach = isResolved && chance(0.09)
  const openOverdue = !isResolved && chance(0.12)

  // 处理耗时的实际倍数：>1 表示超出 SLA 时限（越界），<1 表示提前完成
  const responseFactor = respondBreach ? randFloat(1.05, 2.2, 3) : randFloat(0.12, 0.95, 3)
  const resolveFactor = resolveBreach ? randFloat(1.05, 1.7, 3) : randFloat(0.22, 0.96, 3)
  const responseGapMs = Math.round(sla.responseMinutes * responseFactor) * 60000
  const resolveGapMs = Math.round(sla.resolveMinutes * resolveFactor) * 60000

  // 时间轴自后向前推导，保证 closedAt ≥ resolvedAt ≥ firstResponseAt ≥ createdAt 且均早于当前时刻
  let created: Date
  let resolvedAt: Date | null = null
  let closedAt: Date | null = null

  // 已完结工单必须为「首次响应」留出位置，否则 firstResponseAt 会晚于 resolvedAt
  const createSpanMs = Math.max(resolveGapMs, isResponded ? responseGapMs + 30 * 60000 : 0)

  if (isClosed) {
    // 以关闭时间为锚点向前倒推
    closedAt = randomDatetimeWithin(12)
    resolvedAt = new Date(closedAt.getTime() - randInt(2, 72) * 3600 * 1000)
    created = new Date(resolvedAt.getTime() - createSpanMs)
  } else if (isResolved) {
    resolvedAt = randomDatetimeWithin(12)
    created = new Date(resolvedAt.getTime() - createSpanMs)
  } else {
    // 在处理工单贴近当前时间，使其自然落在 SLA 处理窗口内（刻意超期的除外）
    const factor = openOverdue ? randFloat(1.08, 1.9, 3) : randFloat(0.12, 0.92, 3)
    created = new Date(Date.now() - Math.max(6, Math.round(sla.resolveMinutes * factor)) * 60000)
  }

  const firstResponseAt = isResponded
    ? clampPast(new Date(created.getTime() + responseGapMs), created)
    : null

  const responseDeadline = new Date(created.getTime() + sla.responseMinutes * 60000)
  const resolveDeadline = new Date(created.getTime() + sla.resolveMinutes * 60000)
  const responseOverdue = !!firstResponseAt && firstResponseAt.getTime() > responseDeadline.getTime()
  const resolveOverdue = !!resolvedAt && resolvedAt.getTime() > resolveDeadline.getTime()

  // SLA 状态
  let slaState = 'NORMAL'
  let overdueMinutes = 0
  if (isResolved) {
    const overdue = responseOverdue || resolveOverdue
    slaState = overdue ? 'OVERDUE' : 'NORMAL'
    overdueMinutes =
      resolveOverdue && resolvedAt
        ? Math.round((resolvedAt.getTime() - resolveDeadline.getTime()) / 60000)
        : 0
  } else {
    const now = Date.now()
    const remain = resolveDeadline.getTime() - now
    const total = resolveDeadline.getTime() - created.getTime()
    if (remain < 0) {
      slaState = 'OVERDUE'
      overdueMinutes = Math.round(-remain / 60000)
    } else if (remain / total < 0.2) {
      slaState = 'WARNING'
      overdueMinutes = -Math.round(remain / 60000)
    } else {
      slaState = 'NORMAL'
      overdueMinutes = -Math.round(remain / 60000)
    }
  }

  const assignee = chance(0.85) ? userNameById(pick(ACTIVE_USERS).id) : ''
  const creator = chance(0.7) ? customer.contactName : userNameById(pick(ACTIVE_USERS).id)

  const id = `WO-${fmt(created).slice(0, 10).replace(/-/g, '')}-${seq((i % 9999) + 1)}`
  const title = pick(WO_TITLES[category])
    .replace(/{model}/g, device.model)
    .replace(/{os}/g, 'Android 14 终端')

  // 处理记录
  // 所有处理记录必须落在 (created, logUpperBound] 区间内且时间严格递增：
  // 上界取 resolvedAt（已完结）或 now-1min（在处理），避免出现"回复时间晚于解决时间"这类不自洽
  const logs: WorkorderLog[] = []
  let logIdx = 0
  const logUpperBound = (isResolved && resolvedAt ? resolvedAt.getTime() : Date.now()) - 60000
  let cursor = created.getTime()
  /** 推进处理记录时间游标：至少前进 1 分钟，且不越过上界（触顶后保持平齐，绝不回退） */
  function advance(ms: number): Date {
    cursor = Math.min(Math.max(cursor + ms, cursor + 60000), logUpperBound)
    return new Date(cursor)
  }

  logs.push({
    id: `WL-${id}-${seq(++logIdx, 2)}`,
    workorderId: id,
    type: 'SYSTEM',
    operatorName: '系统',
    content: `工单创建成功，已按 ${priority} 优先级匹配 SLA 策略「${sla.name}」`,
    fromStatus: null,
    toStatus: 'PENDING',
    attachments: [],
    createdAt: fmt(created)
  })

  if (isResponded) {
    logs.push({
      id: `WL-${id}-${seq(++logIdx, 2)}`,
      workorderId: id,
      type: 'ASSIGN',
      operatorName: '服务台-' + chineseName(),
      content: `指派给技术支持工程师 ${assignee || '待分配'}`,
      fromStatus: 'PENDING',
      toStatus: 'ACCEPTED',
      attachments: [],
      createdAt: fmt(advance(20 * 60000))
    })
    // 回复记录在剩余窗口内均匀推进，保证时间单调递增且不越过已解决时刻
    const replyCount = randInt(1, 4)
    for (let r = 0; r < replyCount; r++) {
      const remainMs = Math.max(60000, logUpperBound - cursor)
      const stepMs = Math.min(240 * 60000, Math.max(5 * 60000, Math.round(remainMs / (replyCount - r + 1))))
      const isNote = chance(0.25)
      logs.push({
        id: `WL-${id}-${seq(++logIdx, 2)}`,
        workorderId: id,
        type: isNote ? 'INTERNAL_NOTE' : 'REPLY',
        operatorName: assignee || userNameById(pick(ACTIVE_USERS).id),
        content: isNote ? pick(INTERNAL_NOTES) : pick(REPLIES),
        fromStatus: null,
        toStatus: null,
        attachments: chance(0.25)
          ? [{ name: `处理记录_${seq(r + 1, 2)}.png`, size: randInt(100, 1500) * 1024, url: '#' }]
          : [],
        createdAt: fmt(advance(stepMs))
      })
    }
    if (isResolved && resolvedAt) {
      logs.push({
        id: `WL-${id}-${seq(++logIdx, 2)}`,
        workorderId: id,
        type: 'STATUS_CHANGE',
        operatorName: assignee || '系统',
        content: '问题已处理完成，等待客户确认',
        fromStatus: 'PROCESSING',
        toStatus: 'WAIT_CONFIRM',
        attachments: [],
        createdAt: fmt(resolvedAt)
      })
    }
    if (isClosed && closedAt) {
      logs.push({
        id: `WL-${id}-${seq(++logIdx, 2)}`,
        workorderId: id,
        type: 'STATUS_CHANGE',
        operatorName: '系统',
        content: '客户已确认问题解决，工单关闭',
        fromStatus: 'WAIT_CONFIRM',
        toStatus: 'CLOSED',
        attachments: [],
        createdAt: fmt(closedAt)
      })
    }
  }

  workorderLogs.push(...logs)

  const attachments: Attachment[] = chance(0.55)
    ? [
        { name: `现场照片_${seq(i + 1, 4)}.jpg`, size: randInt(200, 3200) * 1024, url: '#' },
        ...(chance(0.5) ? [{ name: `设备日志_${seq(i + 1, 4)}.txt`, size: randInt(20, 600) * 1024, url: '#' }] : [])
      ]
    : []

  workorders.push({
    id,
    title,
    source: pickWeighted(['CUSTOMER', 'INTERNAL', 'MONITOR_AUTO'], [62, 26, 12]),
    category,
    priority,
    status,
    customerId: customer.id,
    customerName: customer.name,
    contactName: customer.contactName,
    contactPhone: customer.contactPhone,
    deviceId: device.id,
    deviceSn: device.sn,
    deviceModel: device.model,
    description: pick(WO_DESC_TEMPLATES)
      .replace('{time}', `${randInt(8, 18)}:${String(randInt(0, 59)).padStart(2, '0')}`)
      .replace('{n}', String(randInt(3, 60)))
      .replace('{p}', String(randInt(60, 100)))
      .replace('{os}', device.model.includes('GW') ? 'Android 14' : 'iOS 17.5'),
    attachments,
    assigneeId: assignee,
    assigneeName: assignee,
    creatorId: creator,
    creatorName: creator,
    slaPolicyId: sla.id,
    slaPolicyName: sla.name,
    responseDeadline: fmt(responseDeadline),
    resolveDeadline: fmt(resolveDeadline),
    firstResponseAt: firstResponseAt ? fmt(firstResponseAt) : null,
    resolvedAt: resolvedAt ? fmt(resolvedAt) : null,
    closedAt: closedAt ? fmt(closedAt) : null,
    slaState,
    overdueMinutes,
    satisfaction: isClosed ? randFloat(3.0, 5.0, 1) : null,
    logs,
    relatedKnowledgeIds: chance(0.5) ? [`KB-${seq(randInt(1, 75), 4)}`] : [],
    relatedDefectIds: chance(0.2) ? [`BUG-2026-${seq(randInt(1, 165), 4)}`] : [],
    createdAt: fmt(created)
  })
})

// ---------------- 远程会话 ----------------
export const remoteSessions: RemoteSession[] = Array.from({ length: 90 }, (_, i) => {
  const wo = workorders[randInt(0, workorders.length - 1)]
  const eng = engineers[randInt(0, engineers.length - 1)]
  const start = randomDatetimeWithin(9)
  const duration = randInt(12, 180)
  const status = pickWeighted(['REQUESTING', 'CONNECTING', 'ONGOING', 'ENDED'], [5, 6, 9, 80])
  const end = status === 'ENDED' ? new Date(start.getTime() + duration * 60000) : null

  const commands = Array.from({ length: randInt(1, 5) }, (_, ci) => ({
    command: pick([
      'device.reboot',
      'device.get.status',
      'device.config.push',
      'log.collect --tail 500',
      'network.ping 8.8.8.8',
      'firmware.version.query'
    ]),
    at: fmt(new Date(start.getTime() + (ci + 1) * randInt(1, 12) * 60000)),
    result: chance(0.9) ? 'SUCCESS' : 'FAILED'
  }))

  return {
    id: `RS-${fmt(start).slice(0, 10).replace(/-/g, '')}${seq(i + 1, 3)}`,
    customerId: wo.customerId,
    customerName: wo.customerName,
    deviceId: wo.deviceId,
    deviceSn: wo.deviceSn,
    workorderId: chance(0.8) ? wo.id : null,
    engineerId: eng.id,
    engineerName: eng.name,
    startAt: fmt(start),
    endAt: end ? fmt(end) : null,
    durationMinutes: status === 'ENDED' ? duration : 0,
    status,
    recordUrl: status === 'ENDED' ? `#/record/${seq(i + 1, 4)}` : '',
    commands
  }
})

// ---------------- 知识库 ----------------
const KB_ARTICLES: { title: string; category: string; tags: string[]; models: string[]; summary: string }[] = [
  {
    title: 'GW 系列网关批量离线排查指引（DHCP 租约冲突）',
    category: '故障排查',
    tags: ['智能网关', '离线', '网络', 'DHCP'],
    models: ['GW-2100', 'GW-3200 Pro', 'GW-3600'],
    summary: '针对 GW 系列在园区网络中批量离线的问题，提供从指示灯、心跳日志到 DHCP 租约的完整排查路径。'
  },
  {
    title: 'Android 14 终端蓝牙配对后断连问题分析与修复',
    category: '兼容性说明',
    tags: ['蓝牙', 'Android 14', '兼容性'],
    models: ['GW-3200 Pro', 'WB-920 Pro'],
    summary: '分析 Android 14 蓝牙协议栈变更导致的 30 秒断连问题，说明根因、影响范围与固件修复版本。'
  },
  {
    title: 'OTA 升级失败常见错误码对照表',
    category: '固件升级',
    tags: ['OTA', '错误码', '升级失败'],
    models: ['GW-2100', 'GW-3200 Pro', 'IC-7200'],
    summary: '汇总 OTA 升级过程中常见的 12 类错误码，给出对应的原因说明与现场处置建议。'
  },
  {
    title: 'WB-910 手环固件升级操作手册（含电量前置校验）',
    category: '操作手册',
    tags: ['穿戴设备', '固件升级', '操作手册'],
    models: ['WB-910', 'WB-920 Pro'],
    summary: '手把手说明手环固件升级的完整流程、前置条件、异常处理与升级后校验项。'
  },
  {
    title: '车载终端 CT-500 与车机端连接不稳定处理手册',
    category: '故障排查',
    tags: ['车载终端', '车机', '连接稳定性'],
    models: ['CT-500', 'CT-560 Lite'],
    summary: '针对车机端连接频繁掉线的问题，给出协议版本核对、信道调整与固件回滚的操作步骤。'
  },
  {
    title: '工业采集器 Modbus 对接常见问题汇总',
    category: '常见问题',
    tags: ['工业采集器', 'Modbus', '组态'],
    models: ['IC-7200', 'IC-7300'],
    summary: '整理采集器与主流 PLC 对接时的寄存器映射、字节序、超时参数等高频问题及解决办法。'
  },
  {
    title: '小程序端扫码绑定设备失败的排查指南',
    category: '故障排查',
    tags: ['小程序', '绑定', '扫码'],
    models: ['SL-300', 'SL-350 Pro'],
    summary: '覆盖扫码不识别、绑定超时、绑定后不跳转三类现象的排查步骤与客户端版本要求。'
  },
  {
    title: '设备批量导入模板填写说明与校验规则',
    category: '安装配置',
    tags: ['批量导入', '模板', '校验'],
    models: ['GW-2100', 'IC-7200'],
    summary: '说明批量导入 Excel 模板的字段含义、必填规则、格式校验与常见报错处理。'
  },
  {
    title: '远程配置模板参数详解（网关篇）',
    category: '安装配置',
    tags: ['远程配置', '参数', '网关'],
    models: ['GW-2100', 'GW-3200 Pro'],
    summary: '逐项说明网关远程配置模板中的参数含义、取值范围与对业务的实际影响。'
  },
  {
    title: '弱网环境下设备心跳稳定性优化建议',
    category: '兼容性说明',
    tags: ['弱网', '心跳', '稳定性'],
    models: ['GW-3200 Pro', 'IC-7200', 'EL-Edge 860'],
    summary: '基于现场案例总结的弱网心跳参数调优建议，含推荐参数组合与验证方法。'
  },
  {
    title: '边缘计算盒子 AI 推理模型部署指引',
    category: '安装配置',
    tags: ['边缘计算', 'AI', '部署'],
    models: ['EL-Edge 860'],
    summary: '说明推理模型的选择、阈值配置、抽帧策略与性能压测方法。'
  },
  {
    title: '智能门锁固件升级失败的现场处置流程',
    category: '固件升级',
    tags: ['智能门锁', '固件升级', '现场处置'],
    models: ['SL-300', 'SL-350 Pro'],
    summary: '门锁升级失败后的四步现场处置流程，含蓝牙直连升级与返厂判定标准。'
  },
  {
    title: '设备离线告警阈值配置最佳实践',
    category: '常见问题',
    tags: ['告警', '阈值', '配置'],
    models: ['GW-2100', 'GW-3200 Pro', 'IC-7200'],
    summary: '结合不同网络环境给出离线告警阈值的推荐配置，避免误告警与漏告警。'
  },
  {
    title: 'HarmonyOS NEXT 适配说明与已知限制',
    category: '兼容性说明',
    tags: ['HarmonyOS', '适配', '已知问题'],
    models: ['GW-3200 Pro', 'WB-920 Pro'],
    summary: '说明 HarmonyOS NEXT 上的适配进度、已支持能力与当前已知限制。'
  },
  {
    title: '技术服务中心上门服务标准作业流程（SOP）',
    category: '操作手册',
    tags: ['服务流程', 'SOP', '现场服务'],
    models: [],
    summary: '规范上门服务的预约、到场、作业、验收、回访五个环节的标准动作与记录要求。'
  }
]

export const knowledgeArticles: KnowledgeArticle[] = Array.from({ length: 75 }, (_, i) => {
  const seed = KB_ARTICLES[i % KB_ARTICLES.length]
  const suffix = i >= KB_ARTICLES.length ? `（${Math.floor(i / KB_ARTICLES.length) + 1} 版修订）` : ''
  const published = randomDatetimeWithin(14)
  const updated = new Date(published.getTime() + randInt(1, 120) * 24 * 3600 * 1000)
  const author = `技术支持部-${chineseName()}`
  return {
    id: `KB-${seq(i + 1, 4)}`,
    title: seed.title + suffix,
    category: seed.category,
    tags: seed.tags,
    summary: seed.summary,
    content: `<h3>一、适用范围</h3><p>本文适用于 ${seed.models.join('、') || '相关'} 产品线，覆盖现场常见问题场景。</p>
<h3>二、现象确认</h3><p>${seed.summary}</p>
<h3>三、排查步骤</h3><ol><li>确认设备指示灯状态与平台在线情况；</li><li>导出设备最近 500 行日志，重点检索关键词；</li><li>核对终端 App 版本与系统版本是否在兼容列表内；</li><li>按指引执行参数调整并观察 30 分钟。</li></ol>
<h3>四、处置建议</h3><p>如上述步骤无法解决，请通过工单系统提交，并附上设备 SN、日志文件与现场照片，技术支持团队将在 SLA 时限内响应。</p>
<h3>五、相关记录</h3><p>参考兼容性矩阵中对应「设备型号 × 固件版本 × 终端机型」的验证结论。</p>`,
    author,
    views: randInt(80, 6400),
    likes: randInt(3, 420),
    collected: randInt(0, 180),
    status: chance(0.9) ? 'PUBLISHED' : chance(0.6) ? 'DRAFT' : 'OFFLINE',
    relatedDeviceModels: seed.models,
    relatedWorkorderIds: chance(0.5) ? [workorders[randInt(0, workorders.length - 1)].id] : [],
    publishedAt: fmt(published),
    updatedAt: fmt(updated)
  }
})

export { phoneNumber }

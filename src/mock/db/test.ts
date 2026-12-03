// ============================================================
// 兼容性测试：测试计划 / 用例 / 执行记录 / 缺陷 / 测试报告
// 依赖：base.ts, firmware.ts
// ============================================================
import {
  randInt, randFloat, pick, pickMany, chance, pickWeighted, chineseName,
  randomDatetimeWithin, fmt, fmtDate, seq
} from '../random'
import { MODEL_META, terminalModels, users, ACTIVE_USERS, userNameById } from './base'
import { firmwares } from './firmware'
import type { TestPlan, TestCase, TestExecution, Defect, TestReport, Attachment } from '@/types/models'

const CASE_MODULES = [
  '设备绑定', '数据同步', '固件升级', '远程控制', '登录鉴权',
  '消息推送', '界面显示', '蓝牙连接', '网络通信', '性能表现'
]

const CASE_TITLES: Record<string, string[]> = {
  设备绑定: [
    '扫码绑定设备，验证绑定流程与设备信息一致性',
    '手动输入 SN 绑定设备，验证非法 SN 校验',
    '解绑后重新绑定，验证设备状态与历史数据保留',
    '批量绑定 20 台设备，验证绑定成功率与耗时'
  ],
  数据同步: [
    '首次登录后全量同步设备列表，验证数据完整性',
    '断网 5 分钟后恢复，验证增量同步与数据一致性',
    '并发修改同一设备配置，验证冲突处理策略',
    '同步 1000 条历史记录，验证分页拉取正确性'
  ],
  固件升级: [
    '升级至最新固件，验证升级成功率与版本回显',
    '升级过程中断电，验证断点续传能力',
    '电量低于 20% 时发起升级，验证前置校验拦截',
    '灰度分批升级，验证失败率阈值自动暂停'
  ],
  远程控制: [
    '远程重启设备，验证指令下发与回执',
    '远程下发配置模板，验证参数生效',
    '弱网环境远程控制，验证超时重试机制',
    '并发对 50 台设备下发指令，验证队列处理'
  ],
  登录鉴权: ['账号密码登录，验证错误提示与锁定策略', 'Token 过期后自动刷新，验证无感续期', '第三方授权登录，验证绑定关系建立'],
  消息推送: ['设备离线告警推送，验证到达时效', '工单指派通知，验证点击跳转正确性', '关闭通知权限后，验证应用不崩溃'],
  界面显示: ['多分辨率下列表页布局无溢出', '暗色模式下文案与图表可读性', '中文长文案自动换行与截断'],
  蓝牙连接: ['蓝牙配对后保持连接 10 分钟不断开', '多设备同时连接时的连接稳定性', '蓝牙断开后自动重连耗时'],
  网络通信: ['弱网（丢包 20%）下保持心跳稳定', '切换 Wi-Fi 与 4G 网络，验证连接恢复', 'DNS 劫持场景下域名容错'],
  性能表现: ['首页冷启动时间 ≤ 2s', '设备列表滚动 1000 行无明显掉帧', '连续运行 2 小时内存增长 ≤ 10%']
}

// ---------------- 测试用例 ----------------
export const testCases: TestCase[] = []
let caseIdx = 0
CASE_MODULES.forEach((mod) => {
  const titles = CASE_TITLES[mod] || []
  const count = Math.max(1, Math.round(240 / CASE_MODULES.length))
  for (let i = 0; i < count; i++) {
    caseIdx++
    const title = titles[i % titles.length]
    const stepCount = randInt(3, 5)
    const steps = Array.from({ length: stepCount }, (_, si) => ({
      step: `步骤 ${si + 1}：${
        pick([
          '打开 App 并登录测试账号',
          '进入对应功能页面',
          '按预期路径执行操作',
          '观察界面反馈与日志输出',
          '记录耗时与异常信息',
          '清理测试数据并恢复初始状态'
        ])
      }`,
      expect: pick([
        '操作成功且界面反馈符合预期',
        '无异常弹窗、无崩溃、无控制台报错',
        '响应时间在基线范围内（≤ 2s）',
        '数据落库正确，刷新后保持一致',
        '错误场景下给出明确提示文案'
      ])
    }))
    const updated = randomDatetimeWithin(12)
    testCases.push({
      id: `TC-${mod === '设备绑定' ? 'BIND' : mod === '数据同步' ? 'SYNC' : mod === '固件升级' ? 'OTA' : mod === '远程控制' ? 'CTRL' : mod === '登录鉴权' ? 'AUTH' : mod === '消息推送' ? 'PUSH' : mod === '界面显示' ? 'UI' : mod === '蓝牙连接' ? 'BLE' : mod === '网络通信' ? 'NET' : 'PERF'}-${seq(caseIdx, 5)}`,
      module: mod,
      title,
      precondition: pick([
        '已安装最新版本 App 并登录有效账号',
        '设备已激活且处于在线状态',
        '测试环境网络正常，测试机已清除缓存',
        '已准备 2 台以上测试设备与配套测试账号'
      ]),
      steps,
      priority: pickWeighted(['P0', 'P1', 'P2', 'P3'], [18, 34, 33, 15]),
      applicableTerminals: pickMany(
        ['MOBILE', 'TABLET', 'WEB', 'MINIAPP', 'CAR', 'TV', 'SPEAKER', 'WATCH'],
        randInt(1, 3)
      ),
      tags: pickMany(['冒烟', '回归', '兼容性', '性能', '稳定性', '安全', '易用性'], randInt(1, 3)),
      autoTestable: chance(0.35),
      lastUpdatedBy: userNameById(pick(ACTIVE_USERS).id),
      lastUpdatedAt: fmt(updated),
      executionCount: randInt(4, 82),
      passRate: randFloat(72, 99.4, 1)
    })
  }
})

// ---------------- 测试计划 ----------------
const PLAN_STATUS = ['DRAFT', 'RUNNING', 'COMPLETED', 'BLOCKED', 'ARCHIVED']

export const testPlans: TestPlan[] = Array.from({ length: 38 }, (_, i) => {
  const meta = MODEL_META[i % MODEL_META.length]
  const fwList = firmwares.filter((f) => f.model === meta.model)
  const fw = fwList[randInt(0, fwList.length - 1)]
  const status = pickWeighted(PLAN_STATUS, [8, 26, 48, 6, 12])
  const start = randomDatetimeWithin(11)
  const end = new Date(start.getTime() + randInt(7, 45) * 24 * 3600 * 1000)
  const total = randInt(28, 96)
  let executed = 0
  let passed = 0
  let failed = 0
  let blocked = 0
  let skipped = 0
  if (status === 'COMPLETED' || status === 'ARCHIVED') {
    executed = total
    failed = Math.round(total * randFloat(0.03, 0.16, 2))
    blocked = Math.round(total * randFloat(0, 0.05, 2))
    skipped = Math.round(total * randFloat(0, 0.04, 2))
    passed = total - failed - blocked - skipped
  } else if (status === 'RUNNING') {
    executed = Math.floor(total * randFloat(0.2, 0.85, 2))
    failed = Math.round(executed * randFloat(0.03, 0.18, 2))
    blocked = Math.round(executed * randFloat(0, 0.06, 2))
    skipped = Math.round(executed * randFloat(0, 0.05, 2))
    passed = Math.max(0, executed - failed - blocked - skipped)
  } else if (status === 'BLOCKED') {
    executed = Math.floor(total * randFloat(0.05, 0.4, 2))
    blocked = Math.round(executed * randFloat(0.1, 0.3, 2))
    failed = Math.round(executed * randFloat(0.05, 0.2, 2))
    passed = Math.max(0, executed - failed - blocked)
  }

  return {
    id: `TP-2026-${seq(i + 1, 4)}`,
    name: `${meta.model} ${fw.version} 兼容性回归测试（第 ${randInt(1, 3)} 轮）`,
    productLineCode: meta.productLineCode,
    deviceModel: meta.model,
    firmwareVersion: fw.version,
    terminalScope: '手机端 / 平板端 / 小程序端 / Web 端 主要机型',
    startDate: fmtDate(start),
    endDate: fmtDate(end),
    ownerId: pick(ACTIVE_USERS).id,
    ownerName: userNameById(pick(ACTIVE_USERS).id),
    participants: pickMany(users.map((u) => u.name), randInt(2, 5)),
    progress: { total, executed, passed, failed, blocked, skipped },
    passRate: executed > 0 ? Number(((passed / executed) * 100).toFixed(1)) : 0,
    status,
    defectCount: 0,
    description: `本轮测试覆盖 ${meta.model} 在 ${fw.version} 固件下的主要终端兼容性，重点关注蓝牙连接、固件升级与数据同步的稳定性。`,
    createdAt: fmt(start)
  }
})

// ---------------- 用例执行记录 ----------------
export const testExecutions: TestExecution[] = Array.from({ length: 1200 }, (_, i) => {
  const plan = testPlans[i % testPlans.length]
  const tc = testCases[randInt(0, testCases.length - 1)]
  const tm = terminalModels[randInt(0, terminalModels.length - 1)]
  const result = pickWeighted(['PASS', 'FAIL', 'BLOCKED', 'SKIPPED', 'NOT_RUN'], [74, 12, 5, 6, 3])
  const executedAt = randomDatetimeWithin(11)
  return {
    id: `TE-${seq(i + 1, 5)}`,
    planId: plan.id,
    planName: plan.name,
    caseId: tc.id,
    caseTitle: tc.title,
    terminalModelId: tm.id,
    terminalModel: tm.model,
    osVersion: tm.osVersion,
    result,
    duration: randInt(30, 900),
    executorId: pick(ACTIVE_USERS).id,
    executorName: userNameById(pick(ACTIVE_USERS).id),
    executedAt: fmt(executedAt),
    remark:
      result === 'FAIL'
        ? pick(['复现 3 次均失败，已提交缺陷', '首次必现，重启后仍存在', '仅在弱网环境下复现'])
        : result === 'BLOCKED'
          ? '依赖的环境未就绪，暂无法执行'
          : result === 'SKIPPED'
            ? '本轮不覆盖该场景'
            : '',
    attachments:
      result === 'FAIL'
        ? [{ name: `失败截图_${tm.model.replace(/[^\w]/g, '')}.png`, size: randInt(120, 1800) * 1024, url: '#' }]
        : []
  }
})

// ---------------- 缺陷 ----------------
const DEFECT_TITLES = [
  '{model} 在 {os} 上蓝牙配对后 30 秒内自动断开',
  '{model} 页面在 {os} 低端机型上首次加载白屏 2 秒',
  '{model} 固件升级在弱网环境下失败率明显偏高',
  '{model} 在 {os} 上扫码绑定设备后不跳转',
  '{model} 数据同步在 {os} 下出现重复记录',
  '{model} 远程重启指令下发后无回执',
  '{model} 在 {os} 上列表快速滚动出现明显掉帧',
  '{model} 小程序端授权登录偶发闪退',
  '{model} 电量低于 10% 时未触发升级拦截提示',
  '{model} 在 {os} 上图表渲染错位',
  '{model} 消息推送在 {os} 上延迟超过 3 分钟',
  '{model} 断网恢复后心跳未能自动重连'
]

const REPRO_TEMPLATES = [
  '1. 使用 {model} 连接 {os} 终端；\n2. 执行绑定操作并等待 30 秒；\n3. 观察连接状态变化。',
  '1. 在 {os} 终端打开 App；\n2. 进入设备详情页；\n3. 快速上下滚动列表 10 次。',
  '1. 将网络限速至 200Kbps；\n2. 发起固件升级；\n3. 记录升级结果与耗时。'
]

export const defects: Defect[] = Array.from({ length: 165 }, (_, i) => {
  const meta = MODEL_META[i % MODEL_META.length]
  const fwList = firmwares.filter((f) => f.model === meta.model)
  const fw = fwList[randInt(0, fwList.length - 1)]
  const tm = terminalModels[randInt(0, terminalModels.length - 1)]
  const tc = testCases[randInt(0, testCases.length - 1)]
  const plan = testPlans[randInt(0, testPlans.length - 1)]
  const severity = pickWeighted(['FATAL', 'CRITICAL', 'MAJOR', 'MINOR'], [5, 22, 51, 22])
  const status = pickWeighted(['NEW', 'CONFIRMED', 'FIXING', 'TO_VERIFY', 'CLOSED', 'REOPENED'], [12, 14, 16, 12, 40, 6])
  const reporter = userNameById(pick(ACTIVE_USERS).id)
  const assignee = userNameById(pick(ACTIVE_USERS).id)
  const foundAt = randomDatetimeWithin(12)
  const title = pick(DEFECT_TITLES).replace('{model}', meta.model).replace('{os}', tm.osVersion).replace(/{model}/g, meta.model)

  const comments: Defect['comments'] = chance(0.6)
    ? Array.from({ length: randInt(1, 3) }, () => ({
        user: userNameById(pick(ACTIVE_USERS).id),
        content: pick([
          '已定位到蓝牙重连退避算法参数配置不当，正在修复。',
          '本地已复现，与蓝牙协议栈版本相关，需同步硬件组确认。',
          '修复版本已在测试环境验证，请协助回归。',
          '经与客户确认，该场景使用频率较低，可降级处理。'
        ]),
        at: fmt(randomDatetimeWithin(8))
      }))
    : []

  const fixedAt = ['TO_VERIFY', 'CLOSED'].includes(status)
    ? fmt(new Date(foundAt.getTime() + randInt(4, 240) * 3600 * 1000))
    : null
  const closedAt = status === 'CLOSED' && fixedAt
    ? fmt(new Date(new Date(fixedAt).getTime() + randInt(2, 96) * 3600 * 1000))
    : null

  const attachments: Attachment[] = chance(0.7)
    ? [
        { name: `复现截图_${seq(i + 1, 3)}.png`, size: randInt(90, 2200) * 1024, url: '#' },
        ...(chance(0.4) ? [{ name: `日志_${seq(i + 1, 3)}.txt`, size: randInt(10, 300) * 1024, url: '#' }] : [])
      ]
    : []

  return {
    id: `BUG-2026-${seq(i + 1, 4)}`,
    title,
    module: tc.module,
    severity,
    priority: pickWeighted(['P0', 'P1', 'P2', 'P3'], [severity === 'FATAL' ? 60 : severity === 'CRITICAL' ? 40 : 15, 30, 30, 10]),
    status,
    productLineCode: meta.productLineCode,
    deviceModel: meta.model,
    firmwareVersion: fw.version,
    terminalModelId: tm.id,
    terminalModel: tm.model,
    osVersion: tm.osVersion,
    caseId: tc.id,
    planId: plan.id,
    reproduceSteps: pick(REPRO_TEMPLATES).replace(/{model}/g, meta.model).replace(/{os}/g, tm.osVersion),
    actualResult: pick([
      '连接在 28~35 秒之间断开，重复 5 次均可复现',
      '首次进入页面白屏约 1.8~2.4 秒，之后恢复正常',
      '弱网环境下 10 次升级有 4 次失败，返回错误码 0x10'
    ]),
    expectResult: pick(['连接应保持稳定直至主动断开', '页面应在 500ms 内完成首屏渲染', '弱网环境下升级成功率应不低于 90%']),
    assigneeId: assignee,
    assigneeName: assignee,
    reporterId: reporter,
    reporterName: reporter,
    foundAt: fmt(foundAt),
    fixedAt,
    closedAt,
    reopenCount: status === 'REOPENED' ? randInt(1, 3) : chance(0.12) ? 1 : 0,
    comments,
    attachments
  }
})

// 回填计划缺陷数
testPlans.forEach((p) => {
  p.defectCount = defects.filter((d) => d.planId === p.id).length
})

// ---------------- 测试报告 ----------------
export const testReports: TestReport[] = testPlans
  .filter((p) => p.status === 'COMPLETED' || p.status === 'ARCHIVED' || p.status === 'RUNNING')
  .map((p, i) => {
    const list = defects.filter((d) => d.planId === p.id)
    const bySeverity = (['FATAL', 'CRITICAL', 'MAJOR', 'MINOR'] as const).map((s) => ({
      severity: s,
      count: list.filter((d) => d.severity === s).length
    }))
    const byModule = CASE_MODULES.map((m) => ({
      module: m,
      count: list.filter((d) => d.module === m).length
    })).filter((x) => x.count > 0)
    const generated = randomDatetimeWithin(8)
    return {
      id: `TR-${seq(i + 1, 4)}`,
      planId: p.id,
      planName: p.name,
      title: `${p.deviceModel} ${p.firmwareVersion} 兼容性测试报告`,
      passRate: p.passRate,
      caseTotal: p.progress.total,
      caseExecuted: p.progress.executed,
      defectTotal: list.length,
      defectBySeverity: bySeverity,
      defectByModule: byModule,
      conclusion:
        p.passRate >= 92
          ? '本轮测试整体通过率良好，核心功能在覆盖终端上均可正常使用，建议按计划推进灰度发布。'
          : p.passRate >= 80
            ? '本轮测试发现若干兼容性问题，主要集中在低端机型与旧版本系统，建议修复 P0/P1 缺陷后再评估发布。'
            : '本轮测试通过率偏低，存在多个阻断性问题，不建议发布，需完成缺陷修复并安排下一轮回归。',
      generatedBy: userNameById(pick(ACTIVE_USERS).id),
      generatedAt: fmt(generated),
      status: chance(0.75) ? 'PUBLISHED' : 'DRAFT'
    }
  })

export { chineseName }

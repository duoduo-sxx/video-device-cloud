// 冒烟测试：把 mock/db 打包成 CJS 后执行，验证数据初始化与一致性
const path = require('node:path')
const fs = require('node:fs')
const esbuild = require('esbuild')

const root = path.resolve(__dirname, '..')

async function main() {
  const outfile = path.join(root, 'node_modules/.tmp-mock-smoke.cjs')
  await esbuild.build({
    entryPoints: [path.join(root, 'src/mock/db/index.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile,
    logLevel: 'silent',
    alias: { '@': path.join(root, 'src') }
  })

  const db = require(outfile)

  const report = []
  const push = (name, value) => report.push({ 实体: name, 数量: value })

  push('产品线型号', db.MODEL_META.length)
  push('设备', db.devices.length)
  push('设备分组', db.deviceGroups.length)
  push('设备标签', db.deviceTags.length)
  push('配置模板', db.configTemplates.length)
  push('配置下发任务', db.configTasks.length)
  push('固件版本', db.firmwares.length)
  push('OTA 任务', db.otaTasks.length)
  push('升级记录', db.upgradeRecords.length)
  push('终端类型', db.terminalTypes.length)
  push('终端机型', db.terminalModels.length)
  push('OS 版本', db.osVersions.length)
  push('兼容性记录', db.compatibilityRecords.length)
  push('测试计划', db.testPlans.length)
  push('测试用例', db.testCases.length)
  push('用例执行记录', db.testExecutions.length)
  push('缺陷', db.defects.length)
  push('测试报告', db.testReports.length)
  push('工单', db.workorders.length)
  push('工单处理记录', db.workorderLogs.length)
  push('SLA 策略', db.slaPolicies.length)
  push('远程会话', db.remoteSessions.length)
  push('知识库文章', db.knowledgeArticles.length)
  push('客户', db.customers.length)
  push('服务网点', db.outlets.length)
  push('工程师', db.engineers.length)
  push('用户', db.users.length)
  push('角色', db.roles.length)
  push('部门', db.departments.length)
  push('字典类型', db.dictTypes.length)
  push('字典项', db.dictItems.length)
  push('操作日志', db.operationLogs.length)
  push('登录日志', db.loginLogs.length)
  push('站内消息', db.notifications.length)

  console.table(report)

  // ---------- 一致性校验 ----------
  const errors = []

  // 1. 设备固件版本必须存在于该型号固件库
  const fwSet = new Set(db.firmwares.map((f) => `${f.model}|${f.version}`))
  db.devices.forEach((d) => {
    if (!fwSet.has(`${d.model}|${d.firmwareVersion}`)) {
      errors.push(`设备 ${d.id} 的固件版本 ${d.model}/${d.firmwareVersion} 不在固件库中`)
    }
  })

  // 2. 兼容性记录四元组唯一
  const keySet = new Set()
  let dup = 0
  db.compatibilityRecords.forEach((r) => {
    const k = `${r.deviceModel}|${r.firmwareVersion}|${r.terminalModelId}|${r.osVersion}`
    if (keySet.has(k)) dup++
    keySet.add(k)
  })
  if (dup) errors.push(`兼容性记录存在 ${dup} 条重复四元组`)

  // 3. 工单设备 SN 必须命中设备库
  const snSet = new Set(db.devices.map((d) => d.sn))
  let woMiss = 0
  db.workorders.forEach((w) => {
    if (!snSet.has(w.deviceSn)) woMiss++
  })
  if (woMiss) errors.push(`${woMiss} 条工单的设备 SN 未命中设备库`)

  // 4. OTA 任务进度自洽
  db.otaTasks.forEach((t) => {
    const sum = t.progress.success + t.progress.failed + t.progress.pending
    if (sum !== t.progress.total || t.progress.total !== t.deviceTotal) {
      errors.push(`OTA 任务 ${t.id} 进度不自洽：${sum} vs ${t.progress.total} vs ${t.deviceTotal}`)
    }
  })

  // 5. 缺陷关联用例有效
  const caseSet = new Set(db.testCases.map((c) => c.id))
  let defMiss = 0
  db.defects.forEach((d) => {
    if (!caseSet.has(d.caseId)) defMiss++
  })
  if (defMiss) errors.push(`${defMiss} 条缺陷的关联用例无效`)

  // 6. 测试计划进度自洽
  db.testPlans.forEach((p) => {
    if (p.progress.executed > p.progress.total) {
      errors.push(`测试计划 ${p.id} 已执行数超过总数`)
    }
  })

  // 7. 时间范围校验
  const minTime = new Date('2025-01-01T00:00:00').getTime()
  const maxTime = Date.now() + 86400000
  let badTime = 0
  const checkTime = (v) => {
    const t = new Date(String(v).replace(' ', 'T')).getTime()
    if (Number.isNaN(t) || t < minTime || t > maxTime) badTime++
  }
  db.devices.forEach((d) => checkTime(d.createdAt))
  db.workorders.forEach((w) => checkTime(w.createdAt))
  if (badTime) errors.push(`${badTime} 个时间字段超出合理范围`)

  // 7.1 工单时间轴必须单调递增且不早于创建时间、不晚于当前时刻
  let woBad = 0
  const now = Date.now()
  db.workorders.forEach((w) => {
    const t = (v) => new Date(String(v).replace(' ', 'T')).getTime()
    const created = t(w.createdAt)
    if (w.firstResponseAt && t(w.firstResponseAt) < created) woBad++
    if (w.resolvedAt && t(w.resolvedAt) < created) woBad++
    if (w.closedAt && w.resolvedAt && t(w.closedAt) < t(w.resolvedAt)) woBad++
    if (w.closedAt && t(w.closedAt) > now + 60000) woBad++
    if (w.resolvedAt && t(w.resolvedAt) > now + 60000) woBad++
    if (w.firstResponseAt && t(w.firstResponseAt) > now + 60000) woBad++
    const logs = w.logs || []
    for (let i = 1; i < logs.length; i++) {
      if (t(logs[i].createdAt) < t(logs[i - 1].createdAt)) woBad++
      if (t(logs[i].createdAt) > now + 60000) woBad++
    }
  })
  if (woBad) errors.push(`${woBad} 处工单时间轴不自洽`)

  // 7.2 SLA 超时率应落在合理区间（8% ~ 20%）
  const overdueRate = db.workorders.filter((w) => w.slaState === 'OVERDUE').length / db.workorders.length
  if (overdueRate < 0.08 || overdueRate > 0.2) {
    errors.push(`SLA 超时率 ${(overdueRate * 100).toFixed(1)}% 偏离预期区间 8%~20%`)
  }

  // 8. 唯一性校验
  const uniq = (arr, label) => {
    const s = new Set(arr)
    if (s.size !== arr.length) errors.push(`${label}存在重复主键`)
  }
  uniq(db.devices.map((d) => d.id), '设备')
  uniq(db.devices.map((d) => d.sn), '设备 SN')
  uniq(db.firmwares.map((f) => f.id), '固件')
  uniq(db.terminalModels.map((t) => t.id), '终端机型')
  uniq(db.compatibilityRecords.map((c) => c.id), '兼容性记录')
  uniq(db.workorders.map((w) => w.id), '工单')
  uniq(db.defects.map((d) => d.id), '缺陷')
  uniq(db.testCases.map((c) => c.id), '测试用例')

  // 9. 兼容覆盖率可计算
  const cov = db.compatibilityCoverage()
  console.log('\n兼容覆盖率统计：', cov)

  // 10. 矩阵可构建
  const matrix = db.buildMatrix()
  console.log(`矩阵：${matrix.rows.length} 行 × ${matrix.columns.length} 列`)

  console.log('\n设备状态分布：', db.devices.reduce((acc, d) => ((acc[d.status] = (acc[d.status] || 0) + 1), acc), {}))
  console.log('兼容等级分布：', db.compatibilityRecords.reduce((acc, r) => ((acc[r.level] = (acc[r.level] || 0) + 1), acc), {}))
  console.log('工单状态分布：', db.workorders.reduce((acc, w) => ((acc[w.status] = (acc[w.status] || 0) + 1), acc), {}))
  console.log('SLA 状态分布：', db.workorders.reduce((acc, w) => ((acc[w.slaState] = (acc[w.slaState] || 0) + 1), acc), {}))
  console.log(`SLA 超时率：${(overdueRate * 100).toFixed(1)}%`)

  if (errors.length) {
    console.error('\n❌ 一致性校验未通过，共 ' + errors.length + ' 项：')
    errors.slice(0, 30).forEach((e) => console.error('  - ' + e))
    process.exitCode = 1
  } else {
    console.log('\n✅ 全部一致性校验通过')
  }

  try {
    fs.unlinkSync(outfile)
  } catch {
    /* 临时产物清理失败不影响校验结果 */
  }
}

main().catch((e) => {
  console.error('冒烟测试执行失败：', e)
  process.exitCode = 1
})

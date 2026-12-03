// ============================================================
// 兼容性测试 Mock 处理器
// ============================================================
import { createCrud } from './utils'
import type { MockHandler } from '../types'
import { queryList, countBy, percent, avgBy } from '../helper'
import {
  testPlans, testCases, testExecutions, defects, testReports,
  terminalModels, userNameById, ACTIVE_USERS, firmwares
} from '../db'
import { pick, randInt, fmt, seq } from '../random'
import type { TestPlan, TestCase, Defect, TestExecution } from '@/types/models'

const planCrud = createCrud<TestPlan>({
  list: testPlans,
  path: '/test-plans',
  idPrefix: 'TP',
  searchFields: ['id', 'name', 'deviceModel', 'firmwareVersion', 'ownerName'],
  filters: [
    { field: 'status', query: 'status', type: 'array' },
    { field: 'productLineCode', query: 'productLineCode', type: 'array' },
    { field: 'deviceModel', query: 'deviceModel', type: 'array' },
    { field: 'ownerId', query: 'ownerId', type: 'equals' },
    { field: 'startDate', query: 'dateRange', type: 'dateRange' }
  ],
  defaultSort: { field: 'createdAt', order: 'desc' },
  onCreate: (body) => ({
    ...(body as unknown as TestPlan),
    id: `TP-2026-${seq(randInt(100, 999), 4)}`,
    progress: { total: 0, executed: 0, passed: 0, failed: 0, blocked: 0, skipped: 0 },
    passRate: 0,
    defectCount: 0,
    participants: (body.participants as string[]) || [],
    createdAt: fmt(new Date())
  })
})

const caseCrud = createCrud<TestCase>({
  list: testCases,
  path: '/test-cases',
  idPrefix: 'TC',
  searchFields: ['id', 'title', 'module'],
  filters: [
    { field: 'module', query: 'module', type: 'array' },
    { field: 'priority', query: 'priority', type: 'array' }
  ],
  defaultSort: { field: 'lastUpdatedAt', order: 'desc' },
  onCreate: (body) => ({
    ...(body as unknown as TestCase),
    id: `TC-${(body.module as string) === '设备绑定' ? 'BIND' : 'CUSTOM'}-${seq(randInt(1000, 9999), 5)}`,
    executionCount: 0,
    passRate: 0,
    lastUpdatedBy: userNameById(pick(ACTIVE_USERS).id),
    lastUpdatedAt: fmt(new Date())
  })
})

const defectCrud = createCrud<Defect>({
  list: defects,
  path: '/defects',
  idPrefix: 'BUG',
  searchFields: ['id', 'title', 'deviceModel', 'terminalModel', 'assigneeName'],
  filters: [
    { field: 'severity', query: 'severity', type: 'array' },
    { field: 'status', query: 'status', type: 'array' },
    { field: 'module', query: 'module', type: 'array' },
    { field: 'deviceModel', query: 'deviceModel', type: 'array' },
    { field: 'planId', query: 'planId', type: 'equals' },
    { field: 'assigneeId', query: 'assigneeId', type: 'equals' },
    { field: 'reporterId', query: 'reporterId', type: 'equals' },
    { field: 'foundAt', query: 'foundRange', type: 'dateRange' }
  ],
  defaultSort: { field: 'foundAt', order: 'desc' },
  onCreate: (body) => ({
    ...(body as unknown as Defect),
    id: `BUG-2026-${seq(randInt(1000, 9999), 4)}`,
    foundAt: fmt(new Date()),
    fixedAt: null,
    closedAt: null,
    reopenCount: 0,
    comments: [],
    attachments: []
  })
})

export const testHandlers: MockHandler[] = [
  ...planCrud,
  ...caseCrud,
  ...defectCrud,

  // 计划详情扩展：用例执行统计
  {
    method: 'GET',
    url: '/test-plans/:id/summary',
    handler: (ctx) => {
      const plan = testPlans.find((p) => p.id === ctx.params.id)
      if (!plan) throw new Error('测试计划不存在')
      const execs = testExecutions.filter((e) => e.planId === plan.id)
      const planDefects = defects.filter((d) => d.planId === plan.id)
      const byResult = countBy(execs, (e) => e.result)
      return {
        plan,
        executions: execs,
        defects: planDefects,
        byResult,
        passRate: execs.length ? percent(byResult.PASS || 0, execs.length) : plan.passRate,
        avgDuration: avgBy(execs, (e) => e.duration, 0),
        participants: plan.participants
      }
    }
  },
  // 计划内可执行用例（按终端组合）
  {
    method: 'GET',
    url: '/test-plans/:id/cases',
    handler: (ctx) => {
      const plan = testPlans.find((p) => p.id === ctx.params.id)
      const execs = testExecutions.filter((e) => e.planId === ctx.params.id)
      const executedMap = new Map<string, TestExecution>()
      execs.forEach((e) => {
        const key = `${e.caseId}__${e.terminalModelId}`
        if (!executedMap.has(key)) executedMap.set(key, e)
      })
      const pool = testCases.filter((c) =>
        plan ? c.applicableTerminals.includes(plan.deviceModel.includes('GW') ? 'WEB' : 'MOBILE') || true : true
      )
      const list = pool.slice(0, 60).map((c) => {
        const tm = terminalModels[randInt(0, terminalModels.length - 1)]
        const hit = executedMap.get(`${c.id}__${tm.id}`)
        return {
          caseId: c.id,
          title: c.title,
          module: c.module,
          priority: c.priority,
          precondition: c.precondition,
          steps: c.steps,
          terminalModelId: tm.id,
          terminalModel: tm.model,
          osVersion: tm.osVersion,
          result: hit ? hit.result : 'NOT_RUN',
          duration: hit ? hit.duration : 0,
          remark: hit ? hit.remark : '',
          executedAt: hit ? hit.executedAt : ''
        }
      })
      return queryList(list as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['caseId', 'title', 'module'],
        filters: [
          { field: 'result', query: ctx.query.result, type: 'array' },
          { field: 'module', query: ctx.query.module, type: 'array' }
        ]
      } as never)
    }
  },
  // 提交执行结果
  {
    method: 'POST',
    url: '/test-plans/:id/execute',
    handler: (ctx) => {
      const plan = testPlans.find((p) => p.id === ctx.params.id)
      if (!plan) throw new Error('测试计划不存在')
      const items = (ctx.body.items as { caseId: string; terminalModelId: string; result: string; remark: string }[]) || []
      items.forEach((item) => {
        const tm = terminalModels.find((t) => t.id === item.terminalModelId)
        const tc = testCases.find((c) => c.id === item.caseId)
        testExecutions.unshift({
          id: `TE-${seq(randInt(10000, 99999), 5)}`,
          planId: plan.id,
          planName: plan.name,
          caseId: item.caseId,
          caseTitle: tc?.title || '',
          terminalModelId: item.terminalModelId,
          terminalModel: tm?.model || '',
          osVersion: tm?.osVersion || '',
          result: item.result,
          duration: randInt(45, 600),
          executorId: pick(ACTIVE_USERS).id,
          executorName: userNameById(pick(ACTIVE_USERS).id),
          executedAt: fmt(new Date()),
          remark: item.remark || '',
          attachments: []
        })
        if (tc) {
          tc.executionCount += 1
        }
      })
      // 更新计划进度
      plan.progress.executed = Math.min(plan.progress.total, plan.progress.executed + items.length)
      const planExecs = testExecutions.filter((e) => e.planId === plan.id)
      const passCount = planExecs.filter((e) => e.result === 'PASS').length
      plan.progress.passed = passCount
      plan.passRate = planExecs.length ? percent(passCount, planExecs.length) : plan.passRate
      if (plan.progress.executed > 0 && plan.status === 'DRAFT') plan.status = 'RUNNING'
      return { updated: items.length, plan }
    }
  },
  // 生成测试报告
  {
    method: 'POST',
    url: '/test-plans/:id/report',
    handler: (ctx) => {
      const plan = testPlans.find((p) => p.id === ctx.params.id)
      if (!plan) throw new Error('测试计划不存在')
      const exist = testReports.find((r) => r.planId === plan.id)
      const list = defects.filter((d) => d.planId === plan.id)
      if (exist) return exist
      const created = {
        id: `TR-${seq(testReports.length + 1, 4)}`,
        planId: plan.id,
        planName: plan.name,
        title: `${plan.deviceModel} ${plan.firmwareVersion} 兼容性测试报告`,
        passRate: plan.passRate,
        caseTotal: plan.progress.total,
        caseExecuted: plan.progress.executed,
        defectTotal: list.length,
        defectBySeverity: ['FATAL', 'CRITICAL', 'MAJOR', 'MINOR'].map((s) => ({
          severity: s,
          count: list.filter((d) => d.severity === s).length
        })),
        defectByModule: Object.entries(countBy(list, (d) => d.module)).map(([module, count]) => ({ module, count })),
        conclusion:
          plan.passRate >= 92
            ? '本轮测试整体通过率良好，建议按计划推进灰度发布。'
            : plan.passRate >= 80
              ? '发现若干兼容性问题，建议修复 P0/P1 缺陷后再评估发布。'
              : '通过率偏低，存在阻断性问题，不建议发布。',
        generatedBy: userNameById(pick(ACTIVE_USERS).id),
        generatedAt: fmt(new Date()),
        status: 'PUBLISHED' as const
      }
      testReports.unshift(created)
      return created
    }
  },
  { method: 'GET', url: '/test-reports', handler: (ctx) => queryList(testReports as unknown as Record<string, unknown>[], ctx.query, { searchFields: ['id', 'title', 'planName'] } as never) },
  {
    method: 'GET',
    url: '/test-reports/:id',
    handler: (ctx) => {
      const r = testReports.find((x) => x.id === ctx.params.id)
      if (!r) throw new Error('测试报告不存在')
      const plan = testPlans.find((p) => p.id === r.planId)
      const execs = testExecutions.filter((e) => e.planId === r.planId)
      return { report: r, plan, executions: execs.slice(0, 100), defects: defects.filter((d) => d.planId === r.planId) }
    }
  },

  // 执行记录
  {
    method: 'GET',
    url: '/test-executions',
    handler: (ctx) =>
      queryList(testExecutions as unknown as Record<string, unknown>[], ctx.query, {
        searchFields: ['caseId', 'caseTitle', 'terminalModel'],
        filters: [
          { field: 'planId', query: ctx.query.planId, type: 'equals' },
          { field: 'result', query: ctx.query.result, type: 'array' },
          { field: 'executorId', query: ctx.query.executorId, type: 'equals' }
        ],
        defaultSort: { field: 'executedAt', order: 'desc' }
      } as never)
  },

  // 缺陷动作（指派 / 状态流转 / 评论）
  {
    method: 'POST',
    url: '/defects/:id/actions',
    handler: (ctx) => {
      const d = defects.find((x) => x.id === ctx.params.id)
      if (!d) throw new Error('缺陷不存在')
      const action = ctx.body.action as string
      if (action === 'assign') {
        d.assigneeId = ctx.body.assigneeId as string
        d.assigneeName = ctx.body.assigneeName as string
      } else if (action === 'status') {
        const to = ctx.body.status as string
        d.status = to
        if (to === 'CLOSED') d.closedAt = fmt(new Date())
        if (to === 'REOPENED') {
          d.reopenCount += 1
          d.closedAt = null
        }
        if (to === 'TO_VERIFY') d.fixedAt = fmt(new Date())
      } else if (action === 'comment') {
        d.comments.unshift({
          user: userNameById(pick(ACTIVE_USERS).id),
          content: ctx.body.content as string,
          at: fmt(new Date())
        })
      }
      return d
    }
  },

  // 统计
  {
    method: 'GET',
    url: '/test/statistics/overview',
    handler: () => {
      const byResult = countBy(testExecutions, (e) => e.result)
      const bySeverity = countBy(defects, (d) => d.severity)
      const byDefectStatus = countBy(defects, (d) => d.status)
      return {
        planTotal: testPlans.length,
        planRunning: testPlans.filter((p) => p.status === 'RUNNING').length,
        caseTotal: testCases.length,
        executionTotal: testExecutions.length,
        defectTotal: defects.length,
        defectOpen: defects.filter((d) => !['CLOSED'].includes(d.status)).length,
        passRate: percent(byResult.PASS || 0, testExecutions.length),
        byResult: Object.entries(byResult).map(([result, value]) => ({ result, value })),
        bySeverity: Object.entries(bySeverity).map(([severity, value]) => ({ severity, value })),
        byDefectStatus: Object.entries(byDefectStatus).map(([status, value]) => ({ status, value }))
      }
    }
  },
  {
    method: 'GET',
    url: '/test/statistics/defect-by-module',
    handler: () => Object.entries(countBy(defects, (d) => d.module)).map(([module, value]) => ({ module, value })).sort((a, b) => b.value - a.value)
  },
  {
    method: 'GET',
    url: '/test/statistics/executors',
    handler: () => {
      const byUser = countBy(testExecutions, (e) => e.executorName)
      return Object.entries(byUser)
        .map(([name, value]) => {
          const list = testExecutions.filter((e) => e.executorName === name)
          return { name, total: value, passRate: percent(list.filter((e) => e.result === 'PASS').length, value) }
        })
        .sort((a, b) => b.total - a.total)
        .slice(0, 10)
    }
  },
  {
    method: 'GET',
    url: '/test-precondition/options',
    handler: () => ({
      firmwareVersions: Array.from(new Set(firmwares.map((f) => f.version))),
      modules: Array.from(new Set(testCases.map((c) => c.module)))
    })
  }
]

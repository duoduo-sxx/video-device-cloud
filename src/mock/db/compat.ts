// ============================================================
// 兼容性记录（矩阵数据源）
// 依赖：base.ts, firmware.ts
// ============================================================
import {
  randInt, randFloat, pick, chance, pickWeighted, pickMany, shuffle, chineseName,
  randomDatetimeWithin, fmt, seq
} from '../random'
import { MODEL_META, terminalModels, users, ACTIVE_USERS, userNameById } from './base'
import { firmwares } from './firmware'
import { defects } from './test'
import type { CompatibilityRecord, Attachment } from '@/types/models'

const CONCLUSION_BY_LEVEL: Record<string, string[]> = {
  FULL: [
    '全部功能正常，绑定、升级、远程配置、数据同步均通过验证',
    '核心与边缘功能全部验证通过，未发现兼容性问题',
    '全流程回归通过，性能指标符合预期'
  ],
  COMPATIBLE: [
    '功能正常，存在轻微界面适配差异，不影响业务使用',
    '功能完整可用，列表滚动偶有轻微掉帧',
    '核心功能正常，提示文案存在截断但不影响操作'
  ],
  PARTIAL: [
    '核心功能可用，远程配置页面在低内存机型上偶发卡顿',
    '绑定流程正常，但固件升级在弱网下成功率偏低',
    '数据同步可用，首次同步耗时明显长于基线机型',
    '消息推送存在延迟，最长延迟约 3 分钟'
  ],
  INCOMPATIBLE: [
    '核心功能不可用，设备扫描后无法完成绑定流程',
    '蓝牙连接反复断开，无法维持稳定通信',
    '应用启动即崩溃，无法进入主界面'
  ],
  UNTESTED: ['尚未安排该组合的兼容性测试'],
  NOT_APPLICABLE: ['该终端形态不支持本设备型号的连接方式']
}

const ISSUE_BY_LEVEL: Record<string, string> = {
  PARTIAL:
    '在低端机型上进入远程配置页存在约 2 秒白屏；弱网环境下固件升级失败率高于基线 12%',
  INCOMPATIBLE: '设备扫描后握手阶段返回错误码 0x21，无法完成绑定；重启应用后问题依旧',
  COMPATIBLE: '长列表快速滚动时存在轻微掉帧，页面文案在 5.5 英寸以下屏幕出现截断'
}

const SOLUTION_BY_LEVEL: Record<string, string> = {
  PARTIAL: '建议升级至 Android 11 / iOS 16 及以上；临时方案为关闭页面过渡动画，并优先在 Wi-Fi 环境执行升级',
  INCOMPATIBLE: '暂不支持该终端组合，建议客户更换至兼容机型；已列入下一版本优化计划',
  COMPATIBLE: '后续版本将优化长列表渲染性能，不影响当前业务使用'
}

const LEVELS = ['FULL', 'COMPATIBLE', 'PARTIAL', 'INCOMPATIBLE', 'UNTESTED', 'NOT_APPLICABLE']
const LEVEL_BASE_WEIGHTS = [46, 26, 15, 7, 5, 1]

export const compatibilityRecords: CompatibilityRecord[] = []

let crIdx = 0
const usedKeys = new Set<string>()

MODEL_META.forEach((meta) => {
  const fwList = firmwares.filter(
    (f) => f.model === meta.model && ['PUBLISHED', 'GRAYING', 'DEPRECATED', 'OFFLINE'].includes(f.status)
  )
  fwList.forEach((fw) => {
    // 该型号对应的终端机型池
    const pool = terminalModels.filter((tm) => meta.terminalHint.includes(tm.terminalTypeCode))
    const sampleSize = Math.min(pool.length, randInt(46, 64))
    const chosen = shuffle(pool).slice(0, sampleSize)
    chosen.forEach((tm) => {
      const key = `${meta.model}|${fw.version}|${tm.id}|${tm.osVersion}`
      if (usedKeys.has(key)) return
      usedKeys.add(key)

      // 市场占有率越高越容易完全兼容；OS 越新越容易兼容
      const shareBoost = tm.marketShare >= 2 ? 12 : tm.marketShare >= 1 ? 5 : 0
      const osBoost = tm.osVersion.includes('16') || tm.osVersion.includes('17') || tm.osVersion.includes('18') ||
        tm.osVersion.includes('14') ? 6 : 0
      const oldPenalty = tm.osVersion.includes('Android 9') || tm.osVersion.includes('Android 10') || tm.osVersion.includes('iOS 15') ? 10 : 0
      const weights = LEVEL_BASE_WEIGHTS.map((w, i) => {
        if (i === 0) return w + shareBoost + osBoost
        if (i === 2 || i === 3) return Math.max(1, w + oldPenalty - shareBoost)
        return w
      })

      const level = pickWeighted(LEVELS, weights)
      crIdx++

      const verified = randomDatetimeWithin(10)
      const defectIds: string[] = []
      if (['PARTIAL', 'INCOMPATIBLE'].includes(level) && defects.length && chance(0.55)) {
        defectIds.push(defects[randInt(0, defects.length - 1)].id)
      }

      const verifier = chance(0.7)
        ? userNameById(pick(ACTIVE_USERS).id)
        : chineseName()

      const attachments: Attachment[] =
        level === 'UNTESTED'
          ? []
          : [
              {
                name: `${meta.model.replace(/\s/g, '')}_${tm.model.replace(/[^\w\u4e00-\u9fa5]/g, '').slice(0, 16)}_兼容性报告.pdf`,
                size: randInt(300, 2400) * 1024,
                url: '#'
              }
            ]

      compatibilityRecords.push({
        id: `CR-${seq(crIdx, 5)}`,
        productLineCode: meta.productLineCode,
        deviceModel: meta.model,
        firmwareVersion: fw.version,
        terminalTypeCode: tm.terminalTypeCode,
        terminalModelId: tm.id,
        terminalModel: tm.model,
        osVersionId: tm.osVersionId,
        osVersion: tm.osVersion,
        level,
        conclusion: pick(CONCLUSION_BY_LEVEL[level]),
        issueDesc: ISSUE_BY_LEVEL[level] || '',
        solution: SOLUTION_BY_LEVEL[level] || '',
        defectIds,
        testPlanId: chance(0.8) ? `TP-2026-${seq(randInt(1, 38), 4)}` : null,
        verifiedBy: verifier,
        verifiedAt: fmt(verified),
        status: level === 'UNTESTED' ? 'DRAFT' : chance(0.9) ? 'APPROVED' : 'PENDING_REVIEW',
        attachments
      })
    })
  })
})

/** 矩阵查询：行 = 型号|固件版本，列 = 终端机型|OS */
export interface MatrixCell {
  recordId: string | null
  level: string
  verifiedBy: string
  verifiedAt: string
  defectCount: number
  osVersion: string
  conclusion: string
}

export interface MatrixRow {
  key: string
  model: string
  productLineCode: string
  firmwareVersion: string
  cells: Record<string, MatrixCell>
}

export function buildMatrix(rowDim: 'model' | 'firmware' = 'firmware'): { rows: MatrixRow[]; columns: { key: string; label: string; sub: string; terminalTypeCode: string }[] } {
  const columns = terminalModels.map((tm) => ({
    key: `${tm.id}__${tm.osVersion}`,
    label: tm.model,
    sub: tm.osVersion,
    terminalTypeCode: tm.terminalTypeCode
  }))

  const rowsMap = new Map<string, MatrixRow>()
  compatibilityRecords.forEach((r) => {
    const rowKey = `${r.deviceModel}__${r.firmwareVersion}`
    if (!rowsMap.has(rowKey)) {
      rowsMap.set(rowKey, {
        key: rowKey,
        model: r.deviceModel,
        productLineCode: r.productLineCode,
        firmwareVersion: r.firmwareVersion,
        cells: {}
      })
    }
    const row = rowsMap.get(rowKey)!
    row.cells[`${r.terminalModelId}__${r.osVersion}`] = {
      recordId: r.id,
      level: r.level,
      verifiedBy: r.verifiedBy,
      verifiedAt: r.verifiedAt,
      defectCount: r.defectIds.length,
      osVersion: r.osVersion,
      conclusion: r.conclusion
    }
  })

  const rows = Array.from(rowsMap.values())
  if (rowDim === 'model') {
    rows.sort((a, b) => a.model.localeCompare(b.model) || a.firmwareVersion.localeCompare(b.firmwareVersion))
  }
  return { rows, columns }
}

/** 兼容覆盖率统计 */
export function compatibilityCoverage() {
  const total = compatibilityRecords.length
  const tested = compatibilityRecords.filter((r) => r.status === 'APPROVED').length
  const full = compatibilityRecords.filter((r) => r.level === 'FULL').length
  const compatible = compatibilityRecords.filter((r) => r.level === 'COMPATIBLE').length
  const partial = compatibilityRecords.filter((r) => r.level === 'PARTIAL').length
  const incompatible = compatibilityRecords.filter((r) => r.level === 'INCOMPATIBLE').length
  const untested = compatibilityRecords.filter((r) => r.level === 'UNTESTED').length
  const na = compatibilityRecords.filter((r) => r.level === 'NOT_APPLICABLE').length
  return {
    total,
    tested,
    full,
    compatible,
    partial,
    incompatible,
    untested,
    na,
    coverageRate: total ? Number(((tested / total) * 100).toFixed(1)) : 0
  }
}

export { randFloat }

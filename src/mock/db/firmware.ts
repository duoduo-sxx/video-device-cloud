// ============================================================
// 固件版本库 / OTA 任务 / 升级记录
// 依赖：base.ts
// ============================================================
import {
  randInt,
  randFloat,
  pick,
  chance,
  chineseName,
  randomHex,
  randomDatetimeWithin,
  offsetMinutes,
  fmt,
  seq,
  pickWeighted
} from '../random'
import { MODEL_META, users, ACTIVE_USERS, userNameById } from './base'
import type { Firmware, OtaTask, UpgradeRecord, ChangeItem } from '@/types/models'

const RELEASE_FEATURES = [
  '新增双网口故障自动切换策略',
  '支持批量设备分组下发配置',
  '新增设备离线短信告警通道',
  '支持 Modbus TCP 从站模式',
  '新增本地缓存断点续传能力',
  '支持远程固件差分升级',
  '新增设备运行日志一键导出',
  '支持多租户设备数据隔离',
  '新增蓝牙 Mesh 组网能力',
  '支持 OTA 升级包压缩传输'
]

const RELEASE_FIXES = [
  '修复 Android 14 终端蓝牙配对后 30 秒断连问题',
  '修复弱网环境下心跳超时误判离线问题',
  '修复设备重启后配置项丢失问题',
  '修复 HarmonyOS NEXT 上扫码绑定失败问题',
  '修复长时间运行后内存缓慢增长问题',
  '修复夏令时切换后定时任务提前触发问题',
  '修复小程序端授权登录偶发闪退问题',
  '修复固件升级中断后无法重试问题',
  '修复多设备并发升级时任务队列阻塞问题'
]

const RELEASE_OPTS = [
  '优化离线重连退避算法，重连耗时降低 38%',
  '优化心跳包体积，4G 流量消耗下降 22%',
  '优化启动速度，冷启动时间缩短 15%',
  '优化升级包校验流程，校验耗时下降 30%',
  '优化内存占用，常驻内存下降 18%',
  '优化配置下发并发度，批量下发效率提升 40%'
]

function buildChangeLog(): ChangeItem[] {
  const list: ChangeItem[] = []
  const n = randInt(2, 5)
  for (let i = 0; i < n; i++) {
    const r = randInt(1, 10)
    if (r <= 3) list.push({ type: 'FEATURE', desc: pick(RELEASE_FEATURES) })
    else if (r <= 7) list.push({ type: 'FIX', desc: pick(RELEASE_FIXES) })
    else list.push({ type: 'OPTIMIZE', desc: pick(RELEASE_OPTS) })
  }
  return list
}

// ---------------- 固件版本 ----------------
export const firmwares: Firmware[] = []

let fwIdx = 0
MODEL_META.forEach((meta) => {
  const count = randInt(4, 7)
  const versions: { major: number; minor: number; patch: number; stage: string }[] = []
  let major = 1
  let minor = randInt(6, 9)
  let patch = 0
  for (let i = 0; i < count; i++) {
    versions.push({ major, minor, patch, stage: '' })
    patch++
    if (patch > randInt(3, 6)) {
      patch = 0
      minor++
    }
    if (minor > 9) {
      minor = 0
      major++
    }
  }
  // 最后一个作为当前最新：混入灰度/正式
  versions.forEach((v, i) => {
    fwIdx++
    const isLatest = i === count - 1
    const isSecondLatest = i === count - 2
    const versionStr = `v${v.major}.${v.minor}.${v.patch}`
    let type = 'RELEASE'
    let status = 'PUBLISHED'
    if (isLatest && chance(0.4)) {
      type = 'GRAY'
      status = 'GRAYING'
    } else if (!isLatest && !isSecondLatest && chance(0.15)) {
      type = chance(0.6) ? 'BETA' : 'HOTFIX'
    }
    if (i === 0 && chance(0.5)) status = 'DEPRECATED'
    if (!isLatest && !isSecondLatest && chance(0.12)) status = 'OFFLINE'
    if (isLatest && chance(0.1)) status = 'DRAFT'

    const released = randomDatetimeWithin(14)
    const minHW = meta.hardwareVersions[0]
    const prev = i > 0 ? `v${versions[i - 1].major}.${versions[i - 1].minor}.${versions[i - 1].patch}` : 'v1.0.0'

    firmwares.push({
      id: `FW-${seq(fwIdx)}`,
      productLineCode: meta.productLineCode,
      model: meta.model,
      version: versionStr,
      type,
      status,
      fileSize: randInt(8, 46) * 1024 * 1024 + randInt(0, 1024 * 1024),
      md5: randomHex(32),
      sha256: randomHex(64),
      minHardwareVersion: minHW,
      minFirmwareVersion: prev,
      releaseNotes: `## ${meta.model} ${versionStr} 版本说明\n\n本次更新聚焦 **稳定性提升** 与 **兼容性修复**，建议在灰度验证通过后全量推送。\n\n> 升级前请确认设备电量 ≥ 30% 且网络稳定。`,
      changeLog: buildChangeLog(),
      deviceCount: 0,
      upgradeSuccessRate: randFloat(88, 99.6, 1),
      releasedBy: userNameById(pick(ACTIVE_USERS).id),
      releasedAt: fmt(released),
      downloadCount: randInt(120, 12000)
    })
  })
})

export function firmwaresOf(model: string): Firmware[] {
  return firmwares.filter((f) => f.model === model)
}

export function latestFirmwareOf(model: string): Firmware | undefined {
  const list = firmwaresOf(model).filter((f) => f.status === 'PUBLISHED' || f.status === 'GRAYING')
  return list[list.length - 1]
}

// ---------------- OTA 任务 ----------------
const OTA_NAME_TEMPLATES = [
  '{model} {version} 全量升级',
  '{model} {version} 灰度升级（{city}试点）',
  '{model} {version} 定时升级（夜间窗口）',
  '{model} {version} 紧急修复推送',
  '{model} {version} 分批灰度验证'
]

const REGION_KEYWORDS = ['苏州/深圳试点', '华东区域', '华南区域', '华北区域', '西南区域', '工业客户专项']

export const otaTasks: OtaTask[] = Array.from({ length: 46 }, (_, i) => {
  const fw = firmwares[randInt(0, firmwares.length - 1)]
  const strategy = pickWeighted(['IMMEDIATE', 'SCHEDULED', 'GRAY'], [40, 25, 35])
  const status = pickWeighted(
    ['PENDING', 'RUNNING', 'PAUSED', 'SUCCESS', 'PARTIAL_FAILED', 'TERMINATED'],
    [10, 14, 6, 44, 22, 4]
  )
  const deviceTotal = randInt(18, 320)
  let success = 0
  let failed = 0
  let pending = 0
  if (status === 'SUCCESS') {
    success = deviceTotal
  } else if (status === 'RUNNING') {
    const done = Math.floor(deviceTotal * randFloat(0.25, 0.85, 2))
    failed = Math.round(done * randFloat(0.02, 0.09, 2))
    success = done - failed
    pending = deviceTotal - done
  } else if (status === 'PAUSED' || status === 'TERMINATED') {
    const done = Math.floor(deviceTotal * randFloat(0.1, 0.5, 2))
    failed = Math.round(done * randFloat(0.05, 0.18, 2))
    success = done - failed
    pending = deviceTotal - done
  } else if (status === 'PARTIAL_FAILED') {
    failed = Math.round(deviceTotal * randFloat(0.05, 0.22, 2))
    success = deviceTotal - failed
  } else {
    pending = deviceTotal
  }

  const failReasons = ['NETWORK_TIMEOUT', 'LOW_BATTERY', 'SPACE_INSUFFICIENT', 'SIGNATURE_INVALID', 'VERSION_MISMATCH', 'DEVICE_BUSY', 'POWER_OFF']
  const failReasonTop =
    failed > 0
      ? (() => {
          let rest = failed
          const arr: { reason: string; count: number }[] = []
          const chosen = pickWeighted(failReasons, [30, 20, 10, 5, 10, 15, 10])
          const first = Math.max(1, Math.round(failed * 0.55))
          arr.push({ reason: chosen, count: first })
          rest -= first
          if (rest > 0) {
            const second = Math.max(1, Math.round(rest * 0.6))
            arr.push({ reason: pickWeighted(failReasons, [30, 20, 10, 5, 10, 15, 10]), count: second })
            rest -= second
          }
          if (rest > 0) arr.push({ reason: 'UNKNOWN', count: rest })
          return arr
        })()
      : []

  const created = randomDatetimeWithin(11)
  const started = status === 'PENDING' ? null : offsetMinutes(created, 60)
  const finished =
    started && ['SUCCESS', 'PARTIAL_FAILED', 'TERMINATED'].includes(status)
      ? offsetMinutes(started, 60 * 8)
      : null

  const nameTpl = pick(OTA_NAME_TEMPLATES)
  const name = nameTpl
    .replace('{model}', fw.model)
    .replace('{version}', fw.version)
    .replace('{city}', pick(REGION_KEYWORDS))

  return {
    id: `OTA-${fmt(created).slice(0, 10).replace(/-/g, '')}-${seq(i + 1, 3)}`,
    name,
    firmwareId: fw.id,
    firmwareVersion: fw.version,
    productLineCode: fw.productLineCode,
    deviceModel: fw.model,
    deviceScope: {
      type: pick(['GROUP', 'FILTER', 'MANUAL']),
      filterText: `型号 = ${fw.model} 且 当前版本 < ${fw.version}`
    },
    deviceTotal,
    deviceOnline: Math.round(deviceTotal * randFloat(0.88, 0.99, 2)),
    strategy,
    batchConfig: {
      batches: strategy === 'GRAY' ? [10, 30, 60] : [100],
      pauseOnFailRate: pick([3, 5, 8, 10]),
      timeoutMinutes: pick([15, 30, 60]),
      allowRollback: chance(0.75)
    },
    scheduledAt: strategy === 'SCHEDULED' ? fmt(offsetMinutes(created, 60 * 24)) : null,
    status,
    progress: { success, failed, pending, total: deviceTotal },
    successRate: success + failed > 0 ? Number(((success / (success + failed)) * 100).toFixed(1)) : 0,
    failReasonTop,
    createdBy: userNameById(pick(ACTIVE_USERS).id),
    createdAt: fmt(created),
    startedAt: started ? fmt(started) : null,
    finishedAt: finished ? fmt(finished) : null
  }
})

// ---------------- 升级记录 ----------------
export const upgradeRecords: UpgradeRecord[] = Array.from({ length: 800 }, (_, i) => {
  const task = otaTasks[i % otaTasks.length]
  const successCount = task.progress.success
  const failedCount = task.progress.failed
  const idx = i % Math.max(1, task.progress.total)
  const isSuccess = idx < successCount
  const isFailed = !isSuccess && idx < successCount + failedCount
  const result: UpgradeRecord['result'] = isSuccess ? 'SUCCESS' : isFailed ? 'FAILED' : 'PENDING'
  const failReasons = ['NETWORK_TIMEOUT', 'LOW_BATTERY', 'SPACE_INSUFFICIENT', 'SIGNATURE_INVALID', 'VERSION_MISMATCH', 'DEVICE_BUSY', 'POWER_OFF', 'UNKNOWN']
  const startedAt = task.startedAt ? new Date(task.startedAt) : randomDatetimeWithin(6)
  const duration = randInt(35, 420)

  return {
    id: `UR-${seq(i + 1, 5)}`,
    otaTaskId: task.id,
    deviceId: `DEV-${seq(((i * 7) % 520) + 1)}`,
    deviceSn: `SN-${task.deviceModel.split('-')[0].replace(/[^A-Z]/g, '').slice(0, 2)}24A-${seq(((i * 13) % 999999) + 1, 6)}`,
    deviceName: `${pick(REGION_KEYWORDS).replace(/\/.*/, '')}-设备${seq(i + 1, 4)}`,
    fromVersion: `v${randInt(1, 3)}.${randInt(0, 9)}.${randInt(0, 9)}`,
    toVersion: task.firmwareVersion,
    result,
    failReason: result === 'FAILED' ? pick(failReasons) : null,
    duration,
    startedAt: fmt(startedAt),
    finishedAt: result === 'PENDING' ? null : fmt(new Date(startedAt.getTime() + duration * 1000))
  }
})

// 回填固件关联设备数
firmwares.forEach((f) => {
  f.deviceCount = randInt(12, 480)
})

export const FIRMWARE_MODELS = Array.from(new Set(firmwares.map((f) => f.model)))
export { users }

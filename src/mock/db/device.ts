// ============================================================
// 设备资产：分组 / 标签 / 配置模板 / 配置下发任务 / 设备台账
// 依赖：base.ts, firmware.ts
// ============================================================
import {
  randInt,
  randFloat,
  pick,
  pickMany,
  chance,
  pickWeighted,
  randomIp,
  randomMac,
  randomDatetimeWithin,
  fmt,
  seq,
  city
} from '../random'
import { customers, terminalModels, osVersions, users, ACTIVE_USERS, userNameById, MODEL_META } from './base'
import { firmwares, firmwaresOf } from './firmware'
import type { Device, DeviceGroup, DeviceTag, ConfigTemplate, ConfigTask } from '@/types/models'

// ---------------- 设备分组 ----------------
const GROUP_NAMES = [
  '智慧园区', '工业产线', '楼宇自控', '能源监测', '城市照明', '车载车队',
  '零售门店', '医疗终端', '教育设备', '仓储物流'
]

const SUB_GROUP_SUFFIX = ['A 区', 'B 区', 'C 区', '一期', '二期', '试点区', '主干网', '边缘节点']

export const deviceGroups: DeviceGroup[] = []

let grpIdx = 0
MODEL_META.forEach((meta, mi) => {
  // 每个产品线下面挂 2 个二级分组
  const subs = pickMany(SUB_GROUP_SUFFIX, 2)
  subs.forEach((sub, si) => {
    grpIdx++
    deviceGroups.push({
      id: `GRP-${seq(grpIdx, 4)}`,
      parentId: null,
      name: `${GROUP_NAMES[mi % GROUP_NAMES.length]}-${sub}`,
      productLineCode: meta.productLineCode,
      deviceCount: 0,
      sort: si + 1
    })
  })
})

// ---------------- 设备标签 ----------------
const TAG_SEED = [
  { name: '重点保障', color: '#DC2626' },
  { name: '新装设备', color: '#2563EB' },
  { name: '待巡检', color: '#F59E0B' },
  { name: '已过保', color: '#64748B' },
  { name: '试点项目', color: '#8B5CF6' },
  { name: '双网冗余', color: '#0EA5E9' },
  { name: '低频使用', color: '#94A3B8' },
  { name: '高价值资产', color: '#14B8A6' },
  { name: '远程运维', color: '#16A34A' },
  { name: '待固件升级', color: '#F97316' },
  { name: '弱网环境', color: '#F59E0B' },
  { name: '户外部署', color: '#0EA5E9' },
  { name: '临时借用', color: '#64748B' },
  { name: '已验收', color: '#16A34A' },
  { name: '合同编号绑定', color: '#2563EB' },
  { name: '定制固件', color: '#8B5CF6' },
  { name: '需现场支持', color: '#DC2626' },
  { name: '抽样检测', color: '#94A3B8' }
]

export const deviceTags: DeviceTag[] = TAG_SEED.map((t, i) => ({
  id: `TAG-${seq(i + 1, 2)}`,
  name: t.name,
  color: t.color,
  deviceCount: 0
}))

// ---------------- 配置模板 ----------------
export const configTemplates: ConfigTemplate[] = [
  {
    id: 'CFT-001',
    name: '园区网关标准配置',
    productLineCode: 'GW',
    version: 'v1.4',
    params: [
      { key: 'reportInterval', label: '上报间隔（秒）', type: 'number', value: 30, required: true },
      { key: 'heartbeat', label: '心跳周期（秒）', type: 'number', value: 60, required: true },
      { key: 'dhcpEnabled', label: 'DHCP 自动获取', type: 'boolean', value: true, required: false },
      { key: 'dnsPrimary', label: '主 DNS', type: 'string', value: '223.5.5.5', required: false },
      { key: 'logLevel', label: '日志级别', type: 'select', value: 'INFO', required: true, options: ['DEBUG', 'INFO', 'WARN', 'ERROR'] }
    ],
    createdAt: '2026-02-11 10:20:00'
  },
  {
    id: 'CFT-002',
    name: '工业采集器高频采样配置',
    productLineCode: 'IC',
    version: 'v2.0',
    params: [
      { key: 'sampleRate', label: '采样频率（Hz）', type: 'number', value: 200, required: true },
      { key: 'protocol', label: '上行协议', type: 'select', value: 'MQTT', required: true, options: ['MQTT', 'CoAP', 'Modbus', 'HTTP'] },
      { key: 'bufferSize', label: '本地缓存条数', type: 'number', value: 5000, required: false },
      { key: 'resend', label: '断网自动补传', type: 'boolean', value: true, required: false }
    ],
    createdAt: '2026-03-05 14:32:00'
  },
  {
    id: 'CFT-003',
    name: '穿戴设备省电模式配置',
    productLineCode: 'WB',
    version: 'v1.1',
    params: [
      { key: 'uploadInterval', label: '数据上传间隔（分钟）', type: 'number', value: 15, required: true },
      { key: 'screenTimeout', label: '熄屏时间（秒）', type: 'number', value: 10, required: false },
      { key: 'vibrate', label: '消息震动提醒', type: 'boolean', value: true, required: false }
    ],
    createdAt: '2026-04-18 09:05:00'
  },
  {
    id: 'CFT-004',
    name: '车载终端数据回传配置',
    productLineCode: 'CT',
    version: 'v1.8',
    params: [
      { key: 'gpsInterval', label: 'GPS 上报间隔（秒）', type: 'number', value: 20, required: true },
      { key: 'accOffReport', label: '熄火后仍上报', type: 'boolean', value: false, required: false },
      { key: 'server', label: '回传服务器', type: 'string', value: 'iot-cn-east.xingyue-iot.com', required: true }
    ],
    createdAt: '2026-01-22 16:44:00'
  },
  {
    id: 'CFT-005',
    name: '边缘盒子 AI 推理参数',
    productLineCode: 'EL',
    version: 'v3.0',
    params: [
      { key: 'modelName', label: '推理模型', type: 'select', value: 'detect-v4', required: true, options: ['detect-v3', 'detect-v4', 'classify-v2'] },
      { key: 'confidence', label: '置信度阈值', type: 'number', value: 0.75, required: true },
      { key: 'frameSkip', label: '抽帧步长', type: 'number', value: 3, required: false }
    ],
    createdAt: '2026-05-09 11:12:00'
  },
  {
    id: 'CFT-006',
    name: '智能门锁安全策略配置',
    productLineCode: 'SL',
    version: 'v1.0',
    params: [
      { key: 'lockDelay', label: '自动上锁延时（秒）', type: 'number', value: 5, required: true },
      { key: 'falseLock', label: '防尾随锁定', type: 'boolean', value: true, required: false },
      { key: 'pwdRetry', label: '密码错误锁定次数', type: 'number', value: 5, required: true }
    ],
    createdAt: '2026-06-02 08:50:00'
  }
]

// ---------------- 设备台账 ----------------
const DEVICE_LOCATIONS = [
  '1号楼A座', '1号楼B座', '2号楼', '3号楼', '东区厂房', '西区车间', '南门岗', '北区仓库',
  '地下车库B1', '地下车库B2', '主变电站', '配电房', '数据中心', '检验中心', '生产车间A线',
  '生产车间B线', '研发楼', '综合办公楼', '食堂后厨', '污水处理站'
]

const STATUS_WEIGHTS = [62, 18, 8, 7, 3, 2]
const STATUS_VALUES = ['ONLINE', 'OFFLINE', 'ALARM', 'SLEEP', 'PENDING_ACTIVATE', 'DISABLED']

function modelFirmware(model: string): string {
  const list = firmwaresOf(model)
  if (!list.length) return 'v1.0.0'
  // 大部分设备不是最新版，制造「待升级」场景
  const r = randInt(1, 100)
  if (r <= 25) return list[list.length - 1].version
  if (r <= 55) return list[Math.max(0, list.length - 2)].version
  return list[Math.max(0, list.length - 3)].version
}

export const devices: Device[] = Array.from({ length: 520 }, (_, i) => {
  const meta = MODEL_META[i % MODEL_META.length]
  const customer = customers[randInt(0, customers.length - 1)]
  const status = pickWeighted(STATUS_VALUES, STATUS_WEIGHTS)
  const group = deviceGroups.filter((g) => g.productLineCode === meta.productLineCode)
  const grp = group.length ? group[i % group.length] : null
  const fwVersion = modelFirmware(meta.model)
  const activated = randomDatetimeWithin(16)
  const online = status === 'ONLINE' || status === 'ALARM'
  const connectType = pick(meta.connectTypes)
  const isWireless = ['WIFI', '4G', '5G', 'BLUETOOTH', 'NB_IOT', 'ZIGBEE', 'LORA'].includes(connectType)
  const region = customer.region

  const deviceTypeLabel =
    meta.productLineCode === 'GW'
      ? '网关'
      : meta.productLineCode === 'WB'
        ? '手环'
        : meta.productLineCode === 'CT'
          ? '车载终端'
          : meta.productLineCode === 'IC'
            ? '采集器'
            : meta.productLineCode === 'EL'
              ? '边缘盒子'
              : '门锁'

  const heartbeat = online
    ? fmt(new Date(Date.now() - randInt(5, 300) * 1000))
    : fmt(new Date(Date.now() - randInt(1, 240) * 3600 * 1000))

  const bindCount = randInt(0, 3)
  const bindTerminals = pickMany(terminalModels, bindCount).map((tm) => ({
    terminalModelId: tm.id,
    terminalModel: tm.model,
    osVersion: tm.osVersion,
    version: `2.${randInt(6, 9)}.${randInt(0, 9)}`,
    bindAt: fmt(new Date(activated.getTime() + randInt(1, 720) * 3600 * 1000))
  }))

  return {
    id: `DEV-${seq(i + 1)}`,
    sn: `SN-${meta.productLineCode}${String(activated.getFullYear()).slice(2)}${String.fromCharCode(65 + (i % 4))}-${seq(i + 1, 6)}`,
    name: `${customer.name.slice(0, 4)}-${DEVICE_LOCATIONS[i % DEVICE_LOCATIONS.length]}-${deviceTypeLabel}${seq((i % 99) + 1, 2)}`,
    productLineCode: meta.productLineCode,
    model: meta.model,
    hardwareVersion: pick(meta.hardwareVersions),
    firmwareVersion: fwVersion,
    chipModel: pick(meta.chips),
    status,
    connectType,
    online,
    lastHeartbeat: heartbeat,
    activatedAt: fmt(activated),
    signalStrength: isWireless ? randInt(12, 99) : null,
    battery: ['WB', 'SL', 'CT'].includes(meta.productLineCode) ? randInt(6, 100) : null,
    ip: connectType === 'ETHERNET' || connectType === 'WIFI' ? randomIp() : null,
    mac: randomMac(),
    customerId: customer.id,
    customerName: customer.name,
    region,
    groupId: grp ? grp.id : null,
    groupName: grp ? grp.name : '未分组',
    tagIds: pickMany(deviceTags, randInt(0, 3)).map((t) => t.id),
    bindTerminals,
    cpuUsage: status === 'ONLINE' ? randFloat(3, 68, 1) : randFloat(0, 8, 1),
    memUsage: status === 'ONLINE' ? randFloat(18, 82, 1) : randFloat(5, 25, 1),
    uptimeHours: online ? randInt(24, 8760) : 0,
    remark: chance(0.3)
      ? pick([
          '现场反馈信号偶发波动',
          '已完成年度巡检',
          '客户计划搬迁，暂不升级固件',
          '双网口冗余部署',
          '与 PLC 通过 Modbus 对接',
          '电量偏低，已通知更换电池'
        ])
      : '',
    createdAt: fmt(activated),
    updatedAt: heartbeat
  }
})

// 回填统计
customers.forEach((c) => {
  c.deviceCount = devices.filter((d) => d.customerId === c.id).length
})
deviceGroups.forEach((g) => {
  g.deviceCount = devices.filter((d) => d.groupId === g.id).length
})
deviceTags.forEach((t) => {
  t.deviceCount = devices.filter((d) => d.tagIds.includes(t.id)).length
})
firmwares.forEach((f) => {
  const real = devices.filter((d) => d.model === f.model && d.firmwareVersion === f.version).length
  f.deviceCount = real || f.deviceCount
})

// ---------------- 配置下发任务 ----------------
const CONFIG_TASK_STATUS: ConfigTask['status'][] = ['PENDING', 'RUNNING', 'SUCCESS', 'PARTIAL_FAILED', 'FAILED']

export const configTasks: ConfigTask[] = Array.from({ length: 32 }, (_, i) => {
  const tpl = configTemplates[i % configTemplates.length]
  const pool = devices.filter((d) => d.productLineCode === tpl.productLineCode)
  const picked = pickMany(pool, randInt(5, Math.min(60, Math.max(6, pool.length))))
  const status = pickWeighted(CONFIG_TASK_STATUS, [8, 12, 55, 20, 5])
  let successCount = 0
  let failCount = 0
  let pendingCount = 0
  if (status === 'SUCCESS') successCount = picked.length
  else if (status === 'FAILED') failCount = picked.length
  else if (status === 'PENDING') pendingCount = picked.length
  else if (status === 'RUNNING') {
    const done = Math.floor(picked.length * randFloat(0.2, 0.8, 2))
    failCount = Math.round(done * randFloat(0, 0.12, 2))
    successCount = done - failCount
    pendingCount = picked.length - done
  } else {
    failCount = Math.round(picked.length * randFloat(0.04, 0.2, 2))
    successCount = picked.length - failCount
  }
  const created = randomDatetimeWithin(9)
  return {
    id: `CFG-${seq(i + 1)}`,
    name: `${tpl.name} 批量下发-${seq(i + 1, 2)}`,
    templateId: tpl.id,
    templateName: tpl.name,
    productLineCode: tpl.productLineCode,
    deviceIds: picked.map((d) => d.id),
    deviceTotal: picked.length,
    successCount,
    failCount,
    pendingCount,
    status,
    createdBy: userNameById(pick(ACTIVE_USERS).id),
    createdAt: fmt(created),
    finishedAt: ['SUCCESS', 'PARTIAL_FAILED', 'FAILED'].includes(status)
      ? fmt(new Date(created.getTime() + randInt(5, 180) * 60000))
      : null
  }
})

export { users, osVersions, city }

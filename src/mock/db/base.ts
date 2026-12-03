// ============================================================
// 基础数据：产品线元数据、客户、网点、工程师、终端、组织、用户
// 生成顺序：最上游，其他数据集依赖本文件
// ============================================================
import {
  randInt,
  randFloat,
  pick,
  pickMany,
  chance,
  chineseName,
  companyName,
  city,
  phoneNumber,
  randomIp,
  fmt,
  fmtDate,
  randomDatetimeWithin,
  seq
} from '../random'
import type {
  Customer,
  ServiceOutlet,
  Engineer,
  TerminalType,
  TerminalModel,
  OsVersion,
  Department,
  Role,
  User
} from '@/types/models'
import { CITIES } from '../random'

// ---------------- 产品线型号元数据 ----------------
export interface ModelMeta {
  model: string
  productLineCode: string
  chips: string[]
  hardwareVersions: string[]
  connectTypes: string[]
  /** 终端形态倾向（用于兼容性数据生成） */
  terminalHint: string[]
}

export const MODEL_META: ModelMeta[] = [
  {
    model: 'GW-2100',
    productLineCode: 'GW',
    chips: ['瑞芯微 RK3568', '全志 T527'],
    hardwareVersions: ['HW Rev.A', 'HW Rev.B'],
    connectTypes: ['ETHERNET', 'WIFI', '4G'],
    terminalHint: ['WEB', 'MOBILE', 'MINIAPP']
  },
  {
    model: 'GW-3200 Pro',
    productLineCode: 'GW',
    chips: ['瑞芯微 RK3588', '瑞芯微 RK3568'],
    hardwareVersions: ['HW Rev.B', 'HW Rev.C'],
    connectTypes: ['ETHERNET', 'WIFI', '5G'],
    terminalHint: ['WEB', 'MOBILE', 'MINIAPP', 'TABLET']
  },
  {
    model: 'GW-3600',
    productLineCode: 'GW',
    chips: ['瑞芯微 RK3588'],
    hardwareVersions: ['HW Rev.A', 'HW Rev.B'],
    connectTypes: ['ETHERNET', '5G'],
    terminalHint: ['WEB', 'MOBILE']
  },
  {
    model: 'WB-910',
    productLineCode: 'WB',
    chips: ['乐鑫 ESP32-S3'],
    hardwareVersions: ['HW Rev.A', 'HW Rev.B'],
    connectTypes: ['BLUETOOTH', 'WIFI'],
    terminalHint: ['MOBILE', 'WATCH', 'MINIAPP']
  },
  {
    model: 'WB-920 Pro',
    productLineCode: 'WB',
    chips: ['乐鑫 ESP32-S3', '紫光展锐 UIS8910'],
    hardwareVersions: ['HW Rev.B'],
    connectTypes: ['BLUETOOTH', '4G'],
    terminalHint: ['MOBILE', 'WATCH']
  },
  {
    model: 'CT-500',
    productLineCode: 'CT',
    chips: ['高通 QCM2290'],
    hardwareVersions: ['HW Rev.A', 'HW Rev.B'],
    connectTypes: ['4G', 'BLUETOOTH'],
    terminalHint: ['CAR', 'MOBILE']
  },
  {
    model: 'CT-560 Lite',
    productLineCode: 'CT',
    chips: ['联发科 Genio 700'],
    hardwareVersions: ['HW Rev.A'],
    connectTypes: ['4G', 'WIFI'],
    terminalHint: ['CAR']
  },
  {
    model: 'IC-7200',
    productLineCode: 'IC',
    chips: ['地平线 X3M'],
    hardwareVersions: ['HW Rev.A', 'HW Rev.B'],
    connectTypes: ['ETHERNET', 'NB_IOT', 'LORA'],
    terminalHint: ['WEB', 'MOBILE']
  },
  {
    model: 'IC-7300',
    productLineCode: 'IC',
    chips: ['瑞芯微 RK3568'],
    hardwareVersions: ['HW Rev.A'],
    connectTypes: ['ETHERNET', 'WIFI'],
    terminalHint: ['WEB']
  },
  {
    model: 'EL-Edge 860',
    productLineCode: 'EL',
    chips: ['瑞芯微 RK3588', '全志 T527'],
    hardwareVersions: ['HW Rev.A', 'HW Rev.B'],
    connectTypes: ['ETHERNET', '5G'],
    terminalHint: ['WEB', 'TABLET']
  },
  {
    model: 'SL-300',
    productLineCode: 'SL',
    chips: ['乐鑫 ESP32-S3'],
    hardwareVersions: ['HW Rev.A'],
    connectTypes: ['ZIGBEE', 'BLUETOOTH'],
    terminalHint: ['MOBILE', 'MINIAPP', 'SPEAKER']
  },
  {
    model: 'SL-350 Pro',
    productLineCode: 'SL',
    chips: ['紫光展锐 UIS8910'],
    hardwareVersions: ['HW Rev.A', 'HW Rev.B'],
    connectTypes: ['WIFI', 'ZIGBEE'],
    terminalHint: ['MOBILE', 'MINIAPP', 'SPEAKER', 'TV']
  }
]

export const ALL_MODELS = MODEL_META.map((m) => m.model)

export function modelsOf(productLineCode: string): string[] {
  return MODEL_META.filter((m) => m.productLineCode === productLineCode).map((m) => m.model)
}

// ---------------- 客户 ----------------
export const customers: Customer[] = Array.from({ length: 64 }, (_, i) => {
  const level = pickWeightedLevel()
  const createdAt = randomDatetimeWithin(30)
  const serviceStart = randomDatetimeWithin(24)
  const serviceEnd = new Date(serviceStart.getTime() + 365 * 24 * 3600 * 1000)
  return {
    id: `CUS-${seq(i + 1)}`,
    name: companyName(),
    industry: pick(['智慧城市', '工业制造', '智能家居', '能源电力', '地产物业', '交通运输', '医疗健康', '教育科研']),
    level,
    contactName: chineseName(),
    contactPhone: phoneNumber(),
    contactEmail: `contact${seq(i + 1, 3)}@${pick(['163.com', 'qq.com', 'outlook.com', 'aliyun.com'])}`,
    address: `${pick(CITIES)}${pick(['高新技术产业开发区', '经济开发区', '科技园', '产业园', '软件园'])}${randInt(1, 99)}号楼`,
    region: pick(CITIES),
    deviceCount: 0,
    contractNo: `HT-${createdAt.getFullYear()}-${seq(randInt(1, 9999))}`,
    serviceStartAt: fmtDate(serviceStart),
    serviceEndAt: fmtDate(serviceEnd),
    managerId: `USR-${seq(randInt(1, 42), 4)}`,
    managerName: '',
    remark: chance(0.35) ? pick(['续约意向明确', '存在历史欠款，需关注', '战略合作客户，优先响应', '设备分布较分散']) : '',
    createdAt: fmt(createdAt)
  }
})

function pickWeightedLevel(): string {
  const r = randInt(1, 100)
  if (r <= 8) return 'S'
  if (r <= 32) return 'A'
  if (r <= 78) return 'B'
  return 'C'
}

// ---------------- 服务网点 ----------------
export const outlets: ServiceOutlet[] = Array.from({ length: 18 }, (_, i) => {
  const c = pick(CITIES)
  return {
    id: `OUT-${seq(i + 1, 3)}`,
    name: `${c.replace(/市$/, '')}服务中心`,
    region: c,
    address: `${c}${pick(['高新区', '经开区', '科技路', '创业大道'])}${randInt(1, 288)}号`,
    managerName: chineseName(),
    managerPhone: phoneNumber(),
    engineerCount: randInt(2, 9),
    monthOrders: randInt(8, 96),
    avgResponseMinutes: randFloat(9, 78, 0),
    avgScore: randFloat(3.9, 4.9, 1)
  }
})

// ---------------- 工程师 ----------------
const ENGINEER_SKILLS = [
  '智能网关', '穿戴设备', '车载终端', '工业采集器', '边缘计算',
  '固件升级', '网络调试', '蓝牙协议', 'Modbus', 'Zigbee'
]

export const engineers: Engineer[] = Array.from({ length: 46 }, (_, i) => {
  const outlet = outlets[i % outlets.length]
  const level = pick([
    'JUNIOR', 'JUNIOR', 'INTERMEDIATE', 'INTERMEDIATE', 'INTERMEDIATE', 'SENIOR', 'SENIOR', 'EXPERT'
  ])
  const total = randInt(30, 620)
  return {
    id: `ENG-${seq(i + 1, 3)}`,
    name: chineseName(),
    employeeNo: `XY${String(2100 + i)}`,
    outletId: outlet.id,
    outletName: outlet.name,
    level,
    skillTags: pickMany(ENGINEER_SKILLS, randInt(2, 4)),
    certs: pickMany(['厂商认证工程师', '网络工程师(NP)', '物联网应用工程师', '高级技术支持认证'], randInt(1, 3)),
    currentOrders: randInt(0, 9),
    totalOrders: total,
    avgScore: randFloat(3.8, 5.0, 1),
    slaRate: randFloat(82, 99.6, 1),
    status: chance(0.94) ? 'ACTIVE' : chance(0.6) ? 'LEAVE' : 'DISABLED'
  }
})

// ---------------- 终端类型 ----------------
export const terminalTypes: TerminalType[] = [
  { id: 'TT-001', code: 'MOBILE', name: '手机端', description: '手机端 App（Android / iOS / HarmonyOS）', modelCount: 0, status: 'ACTIVE', sort: 1 },
  { id: 'TT-002', code: 'TABLET', name: '平板端', description: '平板电脑端 App，含横竖屏适配', modelCount: 0, status: 'ACTIVE', sort: 2 },
  { id: 'TT-003', code: 'WEB', name: 'Web 端', description: '浏览器 Web 控制台', modelCount: 0, status: 'ACTIVE', sort: 3 },
  { id: 'TT-004', code: 'MINIAPP', name: '小程序端', description: '微信/支付宝小程序', modelCount: 0, status: 'ACTIVE', sort: 4 },
  { id: 'TT-005', code: 'CAR', name: '车机端', description: '车载信息娱乐系统', modelCount: 0, status: 'ACTIVE', sort: 5 },
  { id: 'TT-006', code: 'TV', name: 'TV 端', description: '智能电视与大屏应用', modelCount: 0, status: 'ACTIVE', sort: 6 },
  { id: 'TT-007', code: 'SPEAKER', name: '智能音箱', description: '语音交互终端', modelCount: 0, status: 'ACTIVE', sort: 7 },
  { id: 'TT-008', code: 'WATCH', name: '智能手表', description: '可穿戴终端', modelCount: 0, status: 'ACTIVE', sort: 8 }
]

// ---------------- 操作系统版本 ----------------
interface OsSeed {
  platform: string
  version: string
  codeName: string
  releaseDate: string
  share: number
}

const OS_SEEDS: OsSeed[] = [
  { platform: 'ANDROID', version: 'Android 9', codeName: 'Pie', releaseDate: '2018-08-06', share: 3.2 },
  { platform: 'ANDROID', version: 'Android 10', codeName: 'Q', releaseDate: '2019-09-03', share: 5.6 },
  { platform: 'ANDROID', version: 'Android 11', codeName: 'R', releaseDate: '2020-09-08', share: 9.4 },
  { platform: 'ANDROID', version: 'Android 12', codeName: 'S', releaseDate: '2021-10-04', share: 13.8 },
  { platform: 'ANDROID', version: 'Android 13', codeName: 'Tiramisu', releaseDate: '2022-08-15', share: 18.6 },
  { platform: 'ANDROID', version: 'Android 14', codeName: 'UpsideDownCake', releaseDate: '2023-10-04', share: 24.1 },
  { platform: 'IOS', version: 'iOS 15.7', codeName: '', releaseDate: '2022-09-12', share: 4.1 },
  { platform: 'IOS', version: 'iOS 16.6', codeName: '', releaseDate: '2023-07-24', share: 8.7 },
  { platform: 'IOS', version: 'iOS 17.5', codeName: '', releaseDate: '2024-05-13', share: 19.3 },
  { platform: 'IOS', version: 'iOS 18.0', codeName: '', releaseDate: '2024-09-16', share: 12.4 },
  { platform: 'HARMONYOS', version: 'HarmonyOS 3.1', codeName: '', releaseDate: '2023-03-23', share: 3.6 },
  { platform: 'HARMONYOS', version: 'HarmonyOS 4.0', codeName: '', releaseDate: '2023-08-04', share: 7.2 },
  { platform: 'HARMONYOS', version: 'HarmonyOS 4.2', codeName: '', releaseDate: '2024-01-18', share: 5.1 },
  { platform: 'HARMONYOS', version: 'HarmonyOS NEXT 5.0', codeName: '', releaseDate: '2024-10-22', share: 2.4 },
  { platform: 'WINDOWS', version: 'Windows 10 22H2', codeName: '', releaseDate: '2022-10-18', share: 6.8 },
  { platform: 'WINDOWS', version: 'Windows 11 23H2', codeName: '', releaseDate: '2023-10-31', share: 8.2 },
  { platform: 'WINDOWS', version: 'Windows 11 24H2', codeName: '', releaseDate: '2024-10-01', share: 3.5 },
  { platform: 'MACOS', version: 'macOS 13 Ventura', codeName: 'Ventura', releaseDate: '2022-10-24', share: 1.8 },
  { platform: 'MACOS', version: 'macOS 14 Sonoma', codeName: 'Sonoma', releaseDate: '2023-09-26', share: 2.6 },
  { platform: 'MACOS', version: 'macOS 15 Sequoia', codeName: 'Sequoia', releaseDate: '2024-09-16', share: 1.2 },
  { platform: 'LINUX', version: 'Ubuntu 22.04 LTS', codeName: 'Jammy', releaseDate: '2022-04-21', share: 0.9 },
  { platform: 'LINUX', version: 'CentOS 7.9', codeName: '', releaseDate: '2021-09-14', share: 0.5 },
  { platform: 'RTOS', version: 'AutoLink OS 3.2', codeName: '', releaseDate: '2024-03-12', share: 1.4 },
  { platform: 'RTOS', version: 'AutoLink OS 4.0', codeName: '', releaseDate: '2025-04-08', share: 0.8 },
  { platform: 'RTOS', version: '星屏 OS 2.1', codeName: '', releaseDate: '2024-06-20', share: 1.1 },
  { platform: 'RTOS', version: '语音 OS 1.5', codeName: '', releaseDate: '2024-02-15', share: 0.7 },
  { platform: 'RTOS', version: 'WearOS 4.1', codeName: '', releaseDate: '2024-05-09', share: 0.6 },
  { platform: 'ANDROID', version: 'Android 15', codeName: 'VanillaIceCream', releaseDate: '2024-09-03', share: 8.4 },
  { platform: 'ANDROID', version: 'Android 16', codeName: 'Baklava', releaseDate: '2025-06-10', share: 2.1 },
  { platform: 'IOS', version: 'iOS 14.8', codeName: '', releaseDate: '2021-09-13', share: 1.5 },
  { platform: 'IOS', version: 'iOS 18.4', codeName: '', releaseDate: '2025-03-31', share: 6.7 },
  { platform: 'IOS', version: 'iOS 26.0', codeName: '', releaseDate: '2025-09-15', share: 4.3 },
  { platform: 'HARMONYOS', version: 'HarmonyOS 2.0', codeName: '', releaseDate: '2021-06-02', share: 1.2 },
  { platform: 'HARMONYOS', version: 'HarmonyOS 5.1', codeName: '', releaseDate: '2025-04-10', share: 3.8 },
  { platform: 'WINDOWS', version: 'Windows 10 21H2', codeName: '', releaseDate: '2021-11-16', share: 2.4 },
  { platform: 'WINDOWS', version: 'Windows 11 25H2', codeName: '', releaseDate: '2025-09-30', share: 1.9 },
  { platform: 'MACOS', version: 'macOS 26 Tahoe', codeName: 'Tahoe', releaseDate: '2025-09-15', share: 0.8 },
  { platform: 'LINUX', version: 'Ubuntu 24.04 LTS', codeName: 'Noble', releaseDate: '2024-04-25', share: 1.1 },
  { platform: 'LINUX', version: 'Debian 12', codeName: 'Bookworm', releaseDate: '2023-06-10', share: 0.4 },
  { platform: 'RTOS', version: 'AutoLink OS 4.2', codeName: '', releaseDate: '2025-08-19', share: 0.5 },
  { platform: 'RTOS', version: '星屏 OS 3.0', codeName: '', releaseDate: '2025-03-06', share: 0.6 },
  { platform: 'RTOS', version: 'WearOS 5.0', codeName: '', releaseDate: '2025-07-22', share: 0.4 }
]

export const osVersions: OsVersion[] = OS_SEEDS.map((s, i) => ({
  id: `OS-${seq(i + 1)}`,
  platform: s.platform,
  version: s.version,
  codeName: s.codeName,
  releaseDate: s.releaseDate,
  marketShare: s.share,
  // 发布满 5 年以上的版本视为已停止维护
  status: +new Date(s.releaseDate) < +new Date('2021-01-01') ? 'DEPRECATED' : 'ACTIVE'
}))

export function osByVersion(version: string): OsVersion | undefined {
  return osVersions.find((o) => o.version === version)
}

// ---------------- 终端机型 ----------------
interface ModelSeed {
  type: string
  brand: string
  model: string
  platform: string
  osVersion: string
  resolution: string
  ram: string
  share: number
}

const MOBILE_SEEDS: ModelSeed[] = [
  { type: 'MOBILE', brand: 'Xiaomi', model: 'Xiaomi 14', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1200×2670', ram: '12GB', share: 3.4 },
  { type: 'MOBILE', brand: 'Xiaomi', model: 'Xiaomi 14 Ultra', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1440×3200', ram: '16GB', share: 2.6 },
  { type: 'MOBILE', brand: 'Xiaomi', model: 'Redmi K70', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1220×2712', ram: '12GB', share: 2.9 },
  { type: 'MOBILE', brand: 'Xiaomi', model: 'Redmi Note 12', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1080×2400', ram: '8GB', share: 2.2 },
  { type: 'MOBILE', brand: 'HUAWEI', model: 'HUAWEI Mate 60 Pro', platform: 'HARMONYOS', osVersion: 'HarmonyOS 4.2', resolution: '1260×2720', ram: '12GB', share: 3.1 },
  { type: 'MOBILE', brand: 'HUAWEI', model: 'HUAWEI P60', platform: 'HARMONYOS', osVersion: 'HarmonyOS 4.0', resolution: '1220×2700', ram: '8GB', share: 2.1 },
  { type: 'MOBILE', brand: 'HUAWEI', model: 'HUAWEI nova 12', platform: 'HARMONYOS', osVersion: 'HarmonyOS NEXT 5.0', resolution: '1224×2776', ram: '12GB', share: 1.6 },
  { type: 'MOBILE', brand: 'Apple', model: 'iPhone 15 Pro Max', platform: 'IOS', osVersion: 'iOS 17.5', resolution: '1290×2796', ram: '8GB', share: 3.9 },
  { type: 'MOBILE', brand: 'Apple', model: 'iPhone 15', platform: 'IOS', osVersion: 'iOS 17.5', resolution: '1179×2556', ram: '6GB', share: 3.2 },
  { type: 'MOBILE', brand: 'Apple', model: 'iPhone 14', platform: 'IOS', osVersion: 'iOS 16.6', resolution: '1170×2532', ram: '6GB', share: 2.8 },
  { type: 'MOBILE', brand: 'Apple', model: 'iPhone 13', platform: 'IOS', osVersion: 'iOS 15.7', resolution: '1170×2532', ram: '4GB', share: 2.4 },
  { type: 'MOBILE', brand: 'Apple', model: 'iPhone 16 Pro', platform: 'IOS', osVersion: 'iOS 18.0', resolution: '1206×2622', ram: '8GB', share: 3.0 },
  { type: 'MOBILE', brand: 'vivo', model: 'vivo X100 Pro', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1260×2800', ram: '16GB', share: 2.3 },
  { type: 'MOBILE', brand: 'vivo', model: 'iQOO 12', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1260×2800', ram: '12GB', share: 1.8 },
  { type: 'MOBILE', brand: 'OPPO', model: 'OPPO Find X7 Ultra', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1440×3216', ram: '16GB', share: 2.1 },
  { type: 'MOBILE', brand: 'OPPO', model: 'OPPO Reno11', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1080×2412', ram: '12GB', share: 1.9 },
  { type: 'MOBILE', brand: 'HONOR', model: 'HONOR Magic6 Pro', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1280×2800', ram: '12GB', share: 2.0 },
  { type: 'MOBILE', brand: 'HONOR', model: 'HONOR 100', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1200×2664', ram: '8GB', share: 1.5 },
  { type: 'MOBILE', brand: 'Samsung', model: 'Galaxy S24 Ultra', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1440×3120', ram: '12GB', share: 1.7 },
  { type: 'MOBILE', brand: 'Samsung', model: 'Galaxy A55', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1080×2340', ram: '8GB', share: 1.1 },
  { type: 'MOBILE', brand: 'OnePlus', model: 'OnePlus 12', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1440×3168', ram: '16GB', share: 1.3 },
  { type: 'MOBILE', brand: 'realme', model: 'realme GT5 Pro', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1264×2780', ram: '12GB', share: 1.0 },
  { type: 'MOBILE', brand: 'Motorola', model: 'moto X50 Ultra', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1220×2712', ram: '12GB', share: 0.6 },
  { type: 'MOBILE', brand: 'Nokia', model: 'Nokia G42 5G', platform: 'ANDROID', osVersion: 'Android 12', resolution: '1080×2400', ram: '6GB', share: 0.4 },
  { type: 'MOBILE', brand: 'HUAWEI', model: 'HUAWEI nova 9', platform: 'HARMONYOS', osVersion: 'HarmonyOS 3.1', resolution: '1080×2340', ram: '8GB', share: 0.9 },
  { type: 'MOBILE', brand: 'Xiaomi', model: 'Redmi 9A', platform: 'ANDROID', osVersion: 'Android 10', resolution: '720×1600', ram: '4GB', share: 0.8 },
  { type: 'MOBILE', brand: 'Samsung', model: 'Galaxy A21s', platform: 'ANDROID', osVersion: 'Android 11', resolution: '720×1600', ram: '4GB', share: 0.5 },
  { type: 'MOBILE', brand: 'vivo', model: 'vivo Y33s', platform: 'ANDROID', osVersion: 'Android 11', resolution: '1080×2408', ram: '8GB', share: 0.7 }
]

const TABLET_SEEDS: ModelSeed[] = [
  { type: 'TABLET', brand: 'Apple', model: 'iPad Air（第 5 代）', platform: 'IOS', osVersion: 'iOS 17.5', resolution: '2360×1640', ram: '8GB', share: 1.8 },
  { type: 'TABLET', brand: 'Apple', model: 'iPad Pro 12.9（第 6 代）', platform: 'IOS', osVersion: 'iOS 18.0', resolution: '2732×2048', ram: '16GB', share: 1.2 },
  { type: 'TABLET', brand: 'Apple', model: 'iPad 10', platform: 'IOS', osVersion: 'iOS 16.6', resolution: '2360×1640', ram: '4GB', share: 0.9 },
  { type: 'TABLET', brand: 'Xiaomi', model: '小米平板 6', platform: 'ANDROID', osVersion: 'Android 13', resolution: '2880×1800', ram: '8GB', share: 1.1 },
  { type: 'TABLET', brand: 'Xiaomi', model: 'Redmi Pad SE', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1920×1200', ram: '6GB', share: 0.7 },
  { type: 'TABLET', brand: 'HUAWEI', model: 'HUAWEI MatePad 11', platform: 'HARMONYOS', osVersion: 'HarmonyOS 4.0', resolution: '2560×1600', ram: '8GB', share: 1.3 },
  { type: 'TABLET', brand: 'HUAWEI', model: 'HUAWEI MatePad Pro 13.2', platform: 'HARMONYOS', osVersion: 'HarmonyOS 4.2', resolution: '2880×1920', ram: '12GB', share: 0.8 },
  { type: 'TABLET', brand: 'Samsung', model: 'Galaxy Tab S9', platform: 'ANDROID', osVersion: 'Android 14', resolution: '2960×1848', ram: '12GB', share: 0.6 },
  { type: 'TABLET', brand: 'HONOR', model: 'HONOR Pad 9', platform: 'ANDROID', osVersion: 'Android 13', resolution: '2560×1600', ram: '8GB', share: 0.5 },
  { type: 'TABLET', brand: 'Lenovo', model: '联想小新 Pad Pro 12.7', platform: 'ANDROID', osVersion: 'Android 13', resolution: '2944×1840', ram: '12GB', share: 0.4 }
]

const WEB_SEEDS: ModelSeed[] = [
  { type: 'WEB', brand: 'Google', model: 'Chrome 128（Windows）', platform: 'WINDOWS', osVersion: 'Windows 11 23H2', resolution: '1920×1080', ram: '16GB', share: 6.2 },
  { type: 'WEB', brand: 'Google', model: 'Chrome 128（macOS）', platform: 'MACOS', osVersion: 'macOS 14 Sonoma', resolution: '2560×1600', ram: '16GB', share: 2.8 },
  { type: 'WEB', brand: 'Microsoft', model: 'Edge 128（Windows）', platform: 'WINDOWS', osVersion: 'Windows 11 24H2', resolution: '1920×1080', ram: '16GB', share: 4.1 },
  { type: 'WEB', brand: 'Microsoft', model: 'Edge 128（Windows 10）', platform: 'WINDOWS', osVersion: 'Windows 10 22H2', resolution: '1600×900', ram: '8GB', share: 1.9 },
  { type: 'WEB', brand: 'Mozilla', model: 'Firefox 129（Windows）', platform: 'WINDOWS', osVersion: 'Windows 11 23H2', resolution: '1920×1080', ram: '16GB', share: 0.8 },
  { type: 'WEB', brand: 'Apple', model: 'Safari 17（macOS）', platform: 'MACOS', osVersion: 'macOS 15 Sequoia', resolution: '2880×1800', ram: '18GB', share: 1.4 },
  { type: 'WEB', brand: 'Canonical', model: 'Chrome 128（Ubuntu）', platform: 'LINUX', osVersion: 'Ubuntu 22.04 LTS', resolution: '1920×1080', ram: '16GB', share: 0.5 }
]

const MINIAPP_SEEDS: ModelSeed[] = [
  { type: 'MINIAPP', brand: 'Tencent', model: '微信小程序（iOS 基础库 3.5）', platform: 'IOS', osVersion: 'iOS 17.5', resolution: '自适应', ram: '-', share: 5.4 },
  { type: 'MINIAPP', brand: 'Tencent', model: '微信小程序（Android 基础库 3.5）', platform: 'ANDROID', osVersion: 'Android 14', resolution: '自适应', ram: '-', share: 6.1 },
  { type: 'MINIAPP', brand: 'Tencent', model: '微信小程序（HarmonyOS 基础库 3.4）', platform: 'HARMONYOS', osVersion: 'HarmonyOS 4.2', resolution: '自适应', ram: '-', share: 2.2 },
  { type: 'MINIAPP', brand: 'Alipay', model: '支付宝小程序（iOS）', platform: 'IOS', osVersion: 'iOS 16.6', resolution: '自适应', ram: '-', share: 1.1 },
  { type: 'MINIAPP', brand: 'Alipay', model: '支付宝小程序（Android）', platform: 'ANDROID', osVersion: 'Android 13', resolution: '自适应', ram: '-', share: 1.3 },
  { type: 'MINIAPP', brand: 'Tencent', model: '微信小程序（Android 9 兼容）', platform: 'ANDROID', osVersion: 'Android 9', resolution: '自适应', ram: '-', share: 0.4 }
]

const CAR_SEEDS: ModelSeed[] = [
  { type: 'CAR', brand: '车联', model: 'CA-1200 车机', platform: 'RTOS', osVersion: 'AutoLink OS 3.2', resolution: '1920×720', ram: '4GB', share: 0.7 },
  { type: 'CAR', brand: '车联', model: 'CA-1500 车机', platform: 'RTOS', osVersion: 'AutoLink OS 4.0', resolution: '2560×1080', ram: '8GB', share: 0.5 },
  { type: 'CAR', brand: '驰联', model: 'CL-880 中控屏', platform: 'ANDROID', osVersion: 'Android 12', resolution: '1920×1200', ram: '6GB', share: 0.4 },
  { type: 'CAR', brand: '驰联', model: 'CL-920 中控屏', platform: 'ANDROID', osVersion: 'Android 13', resolution: '2400×1080', ram: '8GB', share: 0.3 }
]

const TV_SEEDS: ModelSeed[] = [
  { type: 'TV', brand: '星屏', model: 'XP-TV55 智能电视', platform: 'RTOS', osVersion: '星屏 OS 2.1', resolution: '3840×2160', ram: '3GB', share: 0.9 },
  { type: 'TV', brand: '星屏', model: 'XP-TV65 Pro', platform: 'RTOS', osVersion: '星屏 OS 2.1', resolution: '3840×2160', ram: '4GB', share: 0.6 },
  { type: 'TV', brand: '星屏', model: 'XP-Box 4K 电视盒子', platform: 'ANDROID', osVersion: 'Android 11', resolution: '3840×2160', ram: '2GB', share: 0.5 }
]

const SPEAKER_SEEDS: ModelSeed[] = [
  { type: 'SPEAKER', brand: '声智', model: 'SZ-A1 智能音箱', platform: 'RTOS', osVersion: '语音 OS 1.5', resolution: '-', ram: '512MB', share: 1.0 },
  { type: 'SPEAKER', brand: '声智', model: 'SZ-A3 Pro 音箱', platform: 'RTOS', osVersion: '语音 OS 1.5', resolution: '触屏 480×480', ram: '1GB', share: 0.6 },
  { type: 'SPEAKER', brand: '声智', model: 'SZ-A5 带屏音箱', platform: 'ANDROID', osVersion: 'Android 10', resolution: '1280×800', ram: '2GB', share: 0.3 }
]

const WATCH_SEEDS: ModelSeed[] = [
  { type: 'WATCH', brand: 'Xiaomi', model: 'Xiaomi Watch S3', platform: 'RTOS', osVersion: 'WearOS 4.1', resolution: '466×466', ram: '512MB', share: 0.8 },
  { type: 'WATCH', brand: 'HUAWEI', model: 'HUAWEI Watch GT4', platform: 'RTOS', osVersion: 'WearOS 4.1', resolution: '466×466', ram: '512MB', share: 0.7 },
  { type: 'WATCH', brand: 'Apple', model: 'Apple Watch Series 9', platform: 'IOS', osVersion: 'iOS 17.5', resolution: '396×484', ram: '1GB', share: 0.6 }
]

const MORE_MOBILE_SEEDS: ModelSeed[] = [
  { type: 'MOBILE', brand: 'Xiaomi', model: 'Xiaomi 13T Pro', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1220×2712', ram: '12GB', share: 1.4 },
  { type: 'MOBILE', brand: 'Xiaomi', model: 'Redmi Note 13 Pro', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1220×2712', ram: '8GB', share: 1.6 },
  { type: 'MOBILE', brand: 'Xiaomi', model: 'Xiaomi Civi 4', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1236×2750', ram: '12GB', share: 0.9 },
  { type: 'MOBILE', brand: 'HUAWEI', model: 'HUAWEI Mate X5', platform: 'HARMONYOS', osVersion: 'HarmonyOS 4.2', resolution: '2496×2224', ram: '16GB', share: 1.1 },
  { type: 'MOBILE', brand: 'HUAWEI', model: 'HUAWEI Pura 70 Pro', platform: 'HARMONYOS', osVersion: 'HarmonyOS 4.2', resolution: '1260×2844', ram: '12GB', share: 1.5 },
  { type: 'MOBILE', brand: 'HUAWEI', model: 'HUAWEI nova 11', platform: 'HARMONYOS', osVersion: 'HarmonyOS 4.0', resolution: '1224×2776', ram: '8GB', share: 0.8 },
  { type: 'MOBILE', brand: 'HONOR', model: 'HONOR Magic5 Pro', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1312×2848', ram: '12GB', share: 1.1 },
  { type: 'MOBILE', brand: 'HONOR', model: 'HONOR X50', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1200×2652', ram: '8GB', share: 0.7 },
  { type: 'MOBILE', brand: 'OPPO', model: 'OPPO Find N3', platform: 'ANDROID', osVersion: 'Android 13', resolution: '2268×2440', ram: '16GB', share: 0.9 },
  { type: 'MOBILE', brand: 'OPPO', model: 'OPPO A2 Pro', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1080×2412', ram: '8GB', share: 0.6 },
  { type: 'MOBILE', brand: 'vivo', model: 'vivo S18 Pro', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1260×2800', ram: '12GB', share: 0.8 },
  { type: 'MOBILE', brand: 'vivo', model: 'vivo Y100', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1080×2400', ram: '8GB', share: 0.6 },
  { type: 'MOBILE', brand: 'Samsung', model: 'Galaxy S23', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1080×2340', ram: '8GB', share: 1.0 },
  { type: 'MOBILE', brand: 'Samsung', model: 'Galaxy Z Flip5', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1080×2640', ram: '8GB', share: 0.5 },
  { type: 'MOBILE', brand: 'Apple', model: 'iPhone 15 Plus', platform: 'IOS', osVersion: 'iOS 17.5', resolution: '1290×2796', ram: '6GB', share: 1.2 },
  { type: 'MOBILE', brand: 'Apple', model: 'iPhone SE（第 3 代）', platform: 'IOS', osVersion: 'iOS 16.6', resolution: '750×1334', ram: '4GB', share: 0.5 },
  { type: 'MOBILE', brand: 'OnePlus', model: 'OnePlus Ace 3', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1264×2780', ram: '12GB', share: 0.8 },
  { type: 'MOBILE', brand: 'realme', model: 'realme GT Neo6', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1264×2780', ram: '12GB', share: 0.5 },
  { type: 'MOBILE', brand: 'Meizu', model: '魅族 21', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1264×2780', ram: '12GB', share: 0.3 },
  { type: 'MOBILE', brand: 'Nubia', model: '红魔 9 Pro', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1260×2800', ram: '16GB', share: 0.3 },
  { type: 'MOBILE', brand: 'Xiaomi', model: 'Redmi 12C', platform: 'ANDROID', osVersion: 'Android 12', resolution: '720×1650', ram: '4GB', share: 0.6 },
  { type: 'MOBILE', brand: 'OPPO', model: 'OPPO A16', platform: 'ANDROID', osVersion: 'Android 11', resolution: '720×1600', ram: '4GB', share: 0.4 },
  { type: 'MOBILE', brand: 'vivo', model: 'vivo Y21s', platform: 'ANDROID', osVersion: 'Android 11', resolution: '720×1600', ram: '4GB', share: 0.4 },
  { type: 'MOBILE', brand: 'Samsung', model: 'Galaxy A13', platform: 'ANDROID', osVersion: 'Android 12', resolution: '720×1600', ram: '4GB', share: 0.4 },
  { type: 'MOBILE', brand: 'HUAWEI', model: 'HUAWEI nova 8', platform: 'HARMONYOS', osVersion: 'HarmonyOS 3.1', resolution: '1080×2340', ram: '8GB', share: 0.5 },
  { type: 'MOBILE', brand: 'HONOR', model: 'HONOR Play 40', platform: 'ANDROID', osVersion: 'Android 12', resolution: '720×1612', ram: '6GB', share: 0.3 },
  { type: 'MOBILE', brand: 'Xiaomi', model: 'Xiaomi MIX Fold 3', platform: 'ANDROID', osVersion: 'Android 13', resolution: '2160×1916', ram: '16GB', share: 0.4 },
  { type: 'MOBILE', brand: 'Google', model: 'Pixel 8 Pro', platform: 'ANDROID', osVersion: 'Android 14', resolution: '1344×2992', ram: '12GB', share: 0.3 },
  { type: 'MOBILE', brand: 'Nothing', model: 'Nothing Phone (2)', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1080×2412', ram: '12GB', share: 0.2 },
  { type: 'MOBILE', brand: 'Apple', model: 'iPhone 12', platform: 'IOS', osVersion: 'iOS 15.7', resolution: '1170×2532', ram: '4GB', share: 0.9 }
]

const MORE_TABLET_SEEDS: ModelSeed[] = [
  { type: 'TABLET', brand: 'Apple', model: 'iPad mini 6', platform: 'IOS', osVersion: 'iOS 17.5', resolution: '2266×1488', ram: '4GB', share: 0.6 },
  { type: 'TABLET', brand: 'Apple', model: 'iPad 9', platform: 'IOS', osVersion: 'iOS 15.7', resolution: '2160×1620', ram: '3GB', share: 0.4 },
  { type: 'TABLET', brand: 'Xiaomi', model: '小米平板 6 Pro', platform: 'ANDROID', osVersion: 'Android 13', resolution: '2880×1800', ram: '12GB', share: 0.7 },
  { type: 'TABLET', brand: 'Xiaomi', model: '小米平板 5', platform: 'ANDROID', osVersion: 'Android 12', resolution: '2560×1600', ram: '6GB', share: 0.4 },
  { type: 'TABLET', brand: 'HUAWEI', model: 'HUAWEI MatePad Air', platform: 'HARMONYOS', osVersion: 'HarmonyOS 4.0', resolution: '2800×1840', ram: '8GB', share: 0.6 },
  { type: 'TABLET', brand: 'HUAWEI', model: 'HUAWEI MatePad SE', platform: 'HARMONYOS', osVersion: 'HarmonyOS 3.1', resolution: '1920×1200', ram: '6GB', share: 0.4 },
  { type: 'TABLET', brand: 'Samsung', model: 'Galaxy Tab A9+', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1920×1200', ram: '8GB', share: 0.4 },
  { type: 'TABLET', brand: 'HONOR', model: 'HONOR Pad X9', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1920×1200', ram: '6GB', share: 0.3 },
  { type: 'TABLET', brand: 'OPPO', model: 'OPPO Pad 2', platform: 'ANDROID', osVersion: 'Android 13', resolution: '2800×2000', ram: '12GB', share: 0.3 },
  { type: 'TABLET', brand: 'vivo', model: 'vivo Pad 3', platform: 'ANDROID', osVersion: 'Android 14', resolution: '2800×1968', ram: '12GB', share: 0.3 },
  { type: 'TABLET', brand: 'Lenovo', model: '联想拯救者 Y700', platform: 'ANDROID', osVersion: 'Android 13', resolution: '2560×1600', ram: '12GB', share: 0.3 },
  { type: 'TABLET', brand: 'Lenovo', model: '联想小新 Pad 2024', platform: 'ANDROID', osVersion: 'Android 13', resolution: '1920×1200', ram: '8GB', share: 0.2 }
]

const MORE_WEB_SEEDS: ModelSeed[] = [
  { type: 'WEB', brand: 'Google', model: 'Chrome 127（Windows）', platform: 'WINDOWS', osVersion: 'Windows 11 23H2', resolution: '2560×1440', ram: '16GB', share: 1.6 },
  { type: 'WEB', brand: 'Microsoft', model: 'Edge 127（Windows 11）', platform: 'WINDOWS', osVersion: 'Windows 11 23H2', resolution: '2560×1440', ram: '16GB', share: 1.2 },
  { type: 'WEB', brand: 'Google', model: 'Chrome 128（macOS Sonoma）', platform: 'MACOS', osVersion: 'macOS 14 Sonoma', resolution: '3024×1964', ram: '18GB', share: 0.9 },
  { type: 'WEB', brand: 'Mozilla', model: 'Firefox 128（Windows 10）', platform: 'WINDOWS', osVersion: 'Windows 10 22H2', resolution: '1366×768', ram: '8GB', share: 0.5 },
  { type: 'WEB', brand: 'Microsoft', model: 'Edge 126（Windows 10）', platform: 'WINDOWS', osVersion: 'Windows 10 22H2', resolution: '1920×1080', ram: '8GB', share: 0.7 },
  { type: 'WEB', brand: 'Google', model: 'Chrome 128（Ubuntu）', platform: 'LINUX', osVersion: 'Ubuntu 22.04 LTS', resolution: '1366×768', ram: '8GB', share: 0.3 }
]

const MORE_MINIAPP_SEEDS: ModelSeed[] = [
  { type: 'MINIAPP', brand: 'Tencent', model: '微信小程序（iOS 基础库 3.4）', platform: 'IOS', osVersion: 'iOS 16.6', resolution: '自适应', ram: '-', share: 1.8 },
  { type: 'MINIAPP', brand: 'Tencent', model: '微信小程序（Android 基础库 3.3）', platform: 'ANDROID', osVersion: 'Android 13', resolution: '自适应', ram: '-', share: 2.2 },
  { type: 'MINIAPP', brand: 'Tencent', model: '微信小程序（Android 基础库 3.2）', platform: 'ANDROID', osVersion: 'Android 12', resolution: '自适应', ram: '-', share: 1.4 },
  { type: 'MINIAPP', brand: 'Tencent', model: '微信小程序（HarmonyOS 基础库 3.3）', platform: 'HARMONYOS', osVersion: 'HarmonyOS 4.0', resolution: '自适应', ram: '-', share: 0.9 },
  { type: 'MINIAPP', brand: 'Alipay', model: '支付宝小程序（HarmonyOS）', platform: 'HARMONYOS', osVersion: 'HarmonyOS 4.2', resolution: '自适应', ram: '-', share: 0.4 },
  { type: 'MINIAPP', brand: 'Tencent', model: '微信小程序（Android 10 兼容）', platform: 'ANDROID', osVersion: 'Android 10', resolution: '自适应', ram: '-', share: 0.3 }
]

const MORE_CAR_SEEDS: ModelSeed[] = [
  { type: 'CAR', brand: '驰联', model: 'CL-600 娱乐屏', platform: 'ANDROID', osVersion: 'Android 11', resolution: '1920×1080', ram: '4GB', share: 0.3 },
  { type: 'CAR', brand: '车联', model: 'CA-900 后装车机', platform: 'RTOS', osVersion: 'AutoLink OS 3.2', resolution: '1280×720', ram: '2GB', share: 0.3 },
  { type: 'CAR', brand: '驰联', model: 'CL-1100 智能座舱', platform: 'ANDROID', osVersion: 'Android 14', resolution: '2560×1440', ram: '16GB', share: 0.2 }
]

const MORE_TV_SEEDS: ModelSeed[] = [
  { type: 'TV', brand: '星屏', model: 'XP-TV75 巨幕电视', platform: 'RTOS', osVersion: '星屏 OS 2.1', resolution: '3840×2160', ram: '4GB', share: 0.4 },
  { type: 'TV', brand: '星屏', model: 'XP-TV43 卧室电视', platform: 'ANDROID', osVersion: 'Android 11', resolution: '1920×1080', ram: '2GB', share: 0.3 },
  { type: 'TV', brand: '星屏', model: 'XP-Cast 投屏器', platform: 'ANDROID', osVersion: 'Android 10', resolution: '1920×1080', ram: '1GB', share: 0.2 }
]

const MORE_SPEAKER_SEEDS: ModelSeed[] = [
  { type: 'SPEAKER', brand: '声智', model: 'SZ-A2 桌面音箱', platform: 'RTOS', osVersion: '语音 OS 1.5', resolution: '-', ram: '512MB', share: 0.5 },
  { type: 'SPEAKER', brand: '声智', model: 'SZ-A6 带屏音箱 Pro', platform: 'ANDROID', osVersion: 'Android 11', resolution: '1280×800', ram: '2GB', share: 0.2 },
  { type: 'SPEAKER', brand: '声智', model: 'SZ-M1 会议音箱', platform: 'RTOS', osVersion: '语音 OS 1.5', resolution: '-', ram: '1GB', share: 0.3 }
]

const MORE_WATCH_SEEDS: ModelSeed[] = [
  { type: 'WATCH', brand: 'Xiaomi', model: 'Xiaomi Watch 2', platform: 'RTOS', osVersion: 'WearOS 4.1', resolution: '466×466', ram: '2GB', share: 0.4 },
  { type: 'WATCH', brand: 'HUAWEI', model: 'HUAWEI Watch 4 Pro', platform: 'RTOS', osVersion: 'WearOS 4.1', resolution: '466×466', ram: '2GB', share: 0.4 },
  { type: 'WATCH', brand: 'HONOR', model: 'HONOR Watch 4', platform: 'RTOS', osVersion: 'WearOS 4.1', resolution: '466×466', ram: '1GB', share: 0.3 },
  { type: 'WATCH', brand: 'Apple', model: 'Apple Watch Ultra 2', platform: 'IOS', osVersion: 'iOS 18.0', resolution: '502×410', ram: '1GB', share: 0.3 }
]

const ALL_SEEDS: ModelSeed[] = [
  ...MOBILE_SEEDS,
  ...MORE_MOBILE_SEEDS,
  ...TABLET_SEEDS,
  ...MORE_TABLET_SEEDS,
  ...WEB_SEEDS,
  ...MORE_WEB_SEEDS,
  ...MINIAPP_SEEDS,
  ...MORE_MINIAPP_SEEDS,
  ...CAR_SEEDS,
  ...MORE_CAR_SEEDS,
  ...TV_SEEDS,
  ...MORE_TV_SEEDS,
  ...SPEAKER_SEEDS,
  ...MORE_SPEAKER_SEEDS,
  ...WATCH_SEEDS,
  ...MORE_WATCH_SEEDS
]

export const terminalModels: TerminalModel[] = ALL_SEEDS.map((s, i) => {
  const os = osByVersion(s.osVersion)
  return {
    id: `TM-${seq(i + 1)}`,
    terminalTypeCode: s.type,
    brand: s.brand,
    model: s.model,
    platform: s.platform,
    osVersionId: os?.id || '',
    osVersion: s.osVersion,
    resolution: s.resolution,
    cpuArch: s.platform === 'WINDOWS' || s.platform === 'LINUX' ? 'x86_64' : 'arm64-v8a',
    ram: s.ram,
    marketShare: s.share,
    status: 'ACTIVE',
    isMainTest: s.share >= 2.0,
    remark: s.share >= 2.0 ? '主力测试机型' : ''
  }
})

// 同步终端类型的机型数量
terminalTypes.forEach((t) => {
  t.modelCount = terminalModels.filter((m) => m.terminalTypeCode === t.code).length
})

// ---------------- 组织架构 ----------------
export const departments: Department[] = [
  { id: 'DEPT-001', parentId: null, name: '总裁办', leaderId: 'USR-0001', leaderName: '', userCount: 2, sort: 1, status: 'ACTIVE' },
  { id: 'DEPT-002', parentId: null, name: '研发中心', leaderId: 'USR-0003', leaderName: '', userCount: 0, sort: 2, status: 'ACTIVE' },
  { id: 'DEPT-0021', parentId: 'DEPT-002', name: '固件研发部', leaderId: '', leaderName: '', userCount: 0, sort: 1, status: 'ACTIVE' },
  { id: 'DEPT-0022', parentId: 'DEPT-002', name: '硬件研发部', leaderId: '', leaderName: '', userCount: 0, sort: 2, status: 'ACTIVE' },
  { id: 'DEPT-0023', parentId: 'DEPT-002', name: '云平台研发部', leaderId: '', leaderName: '', userCount: 0, sort: 3, status: 'ACTIVE' },
  { id: 'DEPT-003', parentId: null, name: '测试中心', leaderId: 'USR-0006', leaderName: '', userCount: 0, sort: 3, status: 'ACTIVE' },
  { id: 'DEPT-0031', parentId: 'DEPT-003', name: '兼容性测试部', leaderId: '', leaderName: '', userCount: 0, sort: 1, status: 'ACTIVE' },
  { id: 'DEPT-0032', parentId: 'DEPT-003', name: '自动化测试部', leaderId: '', leaderName: '', userCount: 0, sort: 2, status: 'ACTIVE' },
  { id: 'DEPT-004', parentId: null, name: '技术服务中心', leaderId: 'USR-0010', leaderName: '', userCount: 0, sort: 4, status: 'ACTIVE' },
  { id: 'DEPT-0041', parentId: 'DEPT-004', name: '服务台', leaderId: '', leaderName: '', userCount: 0, sort: 1, status: 'ACTIVE' },
  { id: 'DEPT-0042', parentId: 'DEPT-004', name: '远程支持组', leaderId: '', leaderName: '', userCount: 0, sort: 2, status: 'ACTIVE' },
  { id: 'DEPT-0043', parentId: 'DEPT-004', name: '现场服务组', leaderId: '', leaderName: '', userCount: 0, sort: 3, status: 'ACTIVE' },
  { id: 'DEPT-005', parentId: null, name: '产品与运营中心', leaderId: 'USR-0016', leaderName: '', userCount: 0, sort: 5, status: 'ACTIVE' },
  { id: 'DEPT-0051', parentId: 'DEPT-005', name: '产品部', leaderId: '', leaderName: '', userCount: 0, sort: 1, status: 'ACTIVE' },
  { id: 'DEPT-0052', parentId: 'DEPT-005', name: '运营部', leaderId: '', leaderName: '', userCount: 0, sort: 2, status: 'ACTIVE' },
  { id: 'DEPT-006', parentId: null, name: '客户成功部', leaderId: 'USR-0020', leaderName: '', userCount: 0, sort: 6, status: 'ACTIVE' }
]

// ---------------- 角色 ----------------
export interface RolePermissionSeed {
  code: string
  name: string
  description: string
  dataScope: string
  menus: string[]
  perms: string[]
}

export const roles: Role[] = [
  {
    id: 'ROLE-001', code: 'SUPER_ADMIN', name: '超级管理员', description: '系统最高权限，拥有全部菜单与操作权限',
    dataScope: 'ALL', menuIds: ['*'], permissionCodes: ['*'], userCount: 0, builtin: true, sort: 1
  },
  {
    id: 'ROLE-002', code: 'SYS_ADMIN', name: '系统管理员', description: '负责组织、用户、角色、字典、日志与系统设置',
    dataScope: 'ALL',
    menuIds: ['M0100', 'M0200', 'M0900'],
    permissionCodes: ['system:dept:manage', 'system:user:manage', 'system:role:manage', 'system:dict:manage', 'system:log:view', 'system:setting:manage'],
    userCount: 0, builtin: true, sort: 2
  },
  {
    id: 'ROLE-003', code: 'TEST_ENGINEER', name: '兼容性测试工程师', description: '负责终端机型库、兼容性矩阵、测试计划与缺陷管理',
    dataScope: 'DEPT_AND_CHILD',
    menuIds: ['M0100', 'M0400', 'M0500'],
    permissionCodes: ['compat:model:manage', 'compat:matrix:view', 'compat:record:manage', 'test:plan:manage', 'test:case:manage', 'test:defect:manage', 'test:report:view'],
    userCount: 0, builtin: false, sort: 3
  },
  {
    id: 'ROLE-004', code: 'FIRMWARE_ENGINEER', name: '固件研发工程师', description: '负责固件版本库、OTA 任务、灰度策略与设备远程配置',
    dataScope: 'DEPT_AND_CHILD',
    menuIds: ['M0100', 'M0200', 'M0300'],
    permissionCodes: ['device:list:view', 'device:config:manage', 'firmware:version:manage', 'firmware:ota:manage', 'firmware:rollback:manage'],
    userCount: 0, builtin: false, sort: 4
  },
  {
    id: 'ROLE-005', code: 'SUPPORT_ENGINEER', name: '技术支持工程师', description: '工单受理与处理、远程协助、知识库维护',
    dataScope: 'DEPT_AND_CHILD',
    menuIds: ['M0100', 'M0200', 'M0600', 'M0700'],
    permissionCodes: ['device:list:view', 'workorder:list:view', 'workorder:detail:handle', 'workorder:remote:manage', 'knowledge:article:manage'],
    userCount: 0, builtin: false, sort: 5
  },
  {
    id: 'ROLE-006', code: 'SERVICE_DESK', name: '服务台坐席', description: '工单登记、派单、回访、SLA 跟进',
    dataScope: 'ALL',
    menuIds: ['M0100', 'M0600'],
    permissionCodes: ['workorder:list:view', 'workorder:list:create', 'workorder:detail:assign', 'workorder:sla:view'],
    userCount: 0, builtin: false, sort: 6
  },
  {
    id: 'ROLE-007', code: 'FIELD_ENGINEER', name: '现场服务工程师', description: '接收并处理现场工单、上传处理记录',
    dataScope: 'SELF',
    menuIds: ['M0100', 'M0600'],
    permissionCodes: ['workorder:list:view', 'workorder:detail:handle'],
    userCount: 0, builtin: false, sort: 7
  },
  {
    id: 'ROLE-008', code: 'OPERATOR', name: '产品运营', description: '查看看板与报表、导出数据',
    dataScope: 'ALL',
    menuIds: ['M0100', 'M0800', 'M0300', 'M0400'],
    permissionCodes: ['dashboard:view', 'analysis:view', 'analysis:export', 'firmware:ota:view', 'compat:matrix:view'],
    userCount: 0, builtin: false, sort: 8
  },
  {
    id: 'ROLE-009', code: 'CUSTOMER', name: '客户', description: '查看自己名下设备、提交工单、查看进度',
    dataScope: 'CUSTOM',
    menuIds: ['M0100', 'M0200', 'M0600'],
    permissionCodes: ['device:list:view', 'workorder:list:view', 'workorder:list:create'],
    userCount: 0, builtin: false, sort: 9
  }
]

// ---------------- 用户 ----------------
export const DEMO_ACCOUNTS = [
  { username: 'admin', label: '超级管理员', roleCode: 'SUPER_ADMIN', desc: '全部功能与配置' },
  { username: 'sysadmin', label: '系统管理员', roleCode: 'SYS_ADMIN', desc: '组织 / 用户 / 角色 / 字典 / 日志' },
  { username: 'tester', label: '兼容性测试工程师', roleCode: 'TEST_ENGINEER', desc: '终端机型库 / 兼容性矩阵 / 测试' },
  { username: 'firmware', label: '固件研发工程师', roleCode: 'FIRMWARE_ENGINEER', desc: '固件版本库 / OTA / 远程配置' },
  { username: 'support', label: '技术支持工程师', roleCode: 'SUPPORT_ENGINEER', desc: '工单 / 远程协助 / 知识库' },
  { username: 'operator', label: '产品运营', roleCode: 'OPERATOR', desc: '看板与报表（只读）' },
  { username: 'customer', label: '客户', roleCode: 'CUSTOMER', desc: '名下设备 / 提交工单' }
]

const USER_DEPT_MAP: { deptId: string; roleId: string; roleCode: string }[] = [
  { deptId: 'DEPT-001', roleId: 'ROLE-001', roleCode: 'SUPER_ADMIN' },
  { deptId: 'DEPT-0052', roleId: 'ROLE-002', roleCode: 'SYS_ADMIN' },
  { deptId: 'DEPT-0031', roleId: 'ROLE-003', roleCode: 'TEST_ENGINEER' },
  { deptId: 'DEPT-0021', roleId: 'ROLE-004', roleCode: 'FIRMWARE_ENGINEER' },
  { deptId: 'DEPT-0042', roleId: 'ROLE-005', roleCode: 'SUPPORT_ENGINEER' },
  { deptId: 'DEPT-0041', roleId: 'ROLE-006', roleCode: 'SERVICE_DESK' },
  { deptId: 'DEPT-0043', roleId: 'ROLE-007', roleCode: 'FIELD_ENGINEER' },
  { deptId: 'DEPT-0052', roleId: 'ROLE-008', roleCode: 'OPERATOR' },
  { deptId: 'DEPT-006', roleId: 'ROLE-009', roleCode: 'CUSTOMER' }
]

function deptNameOf(deptId: string): string {
  return departments.find((d) => d.id === deptId)?.name || '未知部门'
}

export const users: User[] = []

// 先创建 7 个演示账号
DEMO_ACCOUNTS.forEach((acc, i) => {
  const map = USER_DEPT_MAP.find((m) => m.roleCode === acc.roleCode)!
  const role = roles.find((r) => r.code === acc.roleCode)!
  users.push({
    id: `USR-${seq(i + 1)}`,
    username: acc.username,
    name: chineseName(),
    avatar: '',
    phone: phoneNumber(),
    email: `${acc.username}@xingyue-iot.com`,
    deptId: map.deptId,
    deptName: deptNameOf(map.deptId),
    roleIds: [role.id],
    roleNames: [role.name],
    roleCodes: [role.code],
    dataScope: role.dataScope,
    status: 'ACTIVE',
    lastLoginAt: fmt(randomDatetimeWithin(1)),
    lastLoginIp: randomIp(),
    createdAt: fmt(randomDatetimeWithin(30))
  })
})

// 再补足到 42 个普通用户
const DEPT_POOL = [
  { deptId: 'DEPT-0021', roleId: 'ROLE-004', roleCode: 'FIRMWARE_ENGINEER', n: 6 },
  { deptId: 'DEPT-0023', roleId: 'ROLE-004', roleCode: 'FIRMWARE_ENGINEER', n: 4 },
  { deptId: 'DEPT-0031', roleId: 'ROLE-003', roleCode: 'TEST_ENGINEER', n: 8 },
  { deptId: 'DEPT-0032', roleId: 'ROLE-003', roleCode: 'TEST_ENGINEER', n: 4 },
  { deptId: 'DEPT-0041', roleId: 'ROLE-006', roleCode: 'SERVICE_DESK', n: 4 },
  { deptId: 'DEPT-0042', roleId: 'ROLE-005', roleCode: 'SUPPORT_ENGINEER', n: 6 },
  { deptId: 'DEPT-0043', roleId: 'ROLE-007', roleCode: 'FIELD_ENGINEER', n: 6 },
  { deptId: 'DEPT-0051', roleId: 'ROLE-008', roleCode: 'OPERATOR', n: 3 },
  { deptId: 'DEPT-006', roleId: 'ROLE-009', roleCode: 'CUSTOMER', n: 3 },
  { deptId: 'DEPT-0022', roleId: 'ROLE-004', roleCode: 'FIRMWARE_ENGINEER', n: 2 }
]

let userIdx = users.length
DEPT_POOL.forEach((pool) => {
  for (let i = 0; i < pool.n && users.length < 42; i++) {
    userIdx++
    const role = roles.find((r) => r.id === pool.roleId)!
    const name = chineseName()
    users.push({
      id: `USR-${seq(userIdx)}`,
      username: `xy${String(1000 + userIdx)}`,
      name,
      avatar: '',
      phone: phoneNumber(),
      email: `user${userIdx}@xingyue-iot.com`,
      deptId: pool.deptId,
      deptName: deptNameOf(pool.deptId),
      roleIds: [role.id],
      roleNames: [role.name],
      roleCodes: [role.code],
      dataScope: role.dataScope,
      status: chance(0.92) ? 'ACTIVE' : chance(0.6) ? 'DISABLED' : 'LOCKED',
      lastLoginAt: fmt(randomDatetimeWithin(3)),
      lastLoginIp: randomIp(),
      createdAt: fmt(randomDatetimeWithin(30))
    })
  }
})

// 回填：部门负责人、用户数、客户负责人
departments.forEach((d) => {
  const first = users.find((u) => u.deptId === d.id)
  if (first) {
    d.leaderId = d.leaderId || first.id
    d.leaderName = users.find((u) => u.id === d.leaderId)?.name || first.name
  }
  d.userCount = users.filter((u) => u.deptId === d.id).length
})
roles.forEach((r) => {
  r.userCount = users.filter((u) => u.roleIds.includes(r.id)).length
})
customers.forEach((c) => {
  const mgr = users.find((u) => u.id === c.managerId)
  c.managerName = mgr ? mgr.name : chineseName()
})

export function userNameById(id: string): string {
  return users.find((u) => u.id === id)?.name || chineseName()
}

export const ACTIVE_USERS = users.filter((u) => u.status === 'ACTIVE')

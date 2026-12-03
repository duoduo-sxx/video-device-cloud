// ============================================================
// 可复现随机引擎（固定 seed，保证每次刷新数据一致）
// 禁止在业务数据生成中使用 Math.random()
// ============================================================

/** mulberry32 伪随机生成器 */
export function createRandom(seed = 20261013) {
  let a = seed >>> 0
  const next = (): number => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return next
}

let rnd = createRandom(20261013)

/** 重置随机种子 */
export function resetSeed(seed = 20261013): void {
  rnd = createRandom(seed)
}

/** [0,1) 浮点 */
export function rand(): number {
  return rnd()
}

/** [min,max] 整数 */
export function randInt(min: number, max: number): number {
  return Math.floor(rnd() * (max - min + 1)) + min
}

/** [min,max] 浮点，保留 digits 位 */
export function randFloat(min: number, max: number, digits = 1): number {
  const v = rnd() * (max - min) + min
  return Number(v.toFixed(digits))
}

/** 概率命中（0~1） */
export function chance(probability: number): boolean {
  return rnd() < probability
}

/** 数组随机取一个 */
export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(rnd() * arr.length)]
}

/** 数组随机取 n 个（不重复） */
export function pickMany<T>(arr: readonly T[], n: number): T[] {
  const copy = [...arr]
  const result: T[] = []
  const count = Math.min(n, copy.length)
  for (let i = 0; i < count; i++) {
    result.push(copy.splice(Math.floor(rnd() * copy.length), 1)[0])
  }
  return result
}

/** 洗牌 */
export function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/** 按权重取一个（权重数组与 arr 等长） */
export function pickWeighted<T>(arr: readonly T[], weights: readonly number[]): T {
  const total = weights.reduce((s, w) => s + w, 0)
  let r = rnd() * total
  for (let i = 0; i < arr.length; i++) {
    r -= weights[i]
    if (r <= 0) return arr[i]
  }
  return arr[arr.length - 1]
}

/** 生成指定概率分布的占比数组，总和为 total */
export function distribute(total: number, weights: number[]): number[] {
  const sum = weights.reduce((s, w) => s + w, 0)
  const raw = weights.map((w) => (w / sum) * total)
  const result = raw.map((v) => Math.floor(v))
  let rest = total - result.reduce((s, v) => s + v, 0)
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac)
  let idx = 0
  while (rest > 0) {
    result[order[idx % order.length].i]++
    rest--
    idx++
  }
  return result
}

// ============================================================
// 中文词库
// ============================================================

export const SURNAMES = [
  '张', '王', '李', '赵', '刘', '陈', '杨', '黄', '周', '吴',
  '徐', '孙', '马', '朱', '胡', '郭', '林', '何', '高', '罗',
  '郑', '梁', '谢', '宋', '唐', '许', '韩', '冯', '邓', '曹',
  '彭', '曾', '肖', '田', '董', '袁', '潘', '于', '蒋', '蔡'
]

export const GIVEN_NAMES = [
  '伟', '芳', '娜', '敏', '静', '强', '磊', '洋', '艳', '勇',
  '军', '杰', '娟', '涛', '明', '超', '秀英', '霞', '平', '刚',
  '桂英', '文博', '砚舟', '文轩', '子涵', '雨桐', '浩然', '思远',
  '梓萱', '晨曦', '宇轩', '若曦', '嘉睿', '静怡', '锦程', '亦舟',
  '书瑶', '泽宇', '铭轩', '清越', '知远', '映雪', '亦辰', '怀瑾'
]

export const CITIES = [
  '北京市', '上海市', '广州市', '深圳市', '杭州市', '南京市', '苏州市',
  '成都市', '武汉市', '西安市', '重庆市', '天津市', '长沙市', '郑州市',
  '青岛市', '宁波市', '无锡市', '佛山市', '东莞市', '合肥市', '福州市',
  '厦门市', '济南市', '大连市', '沈阳市', '昆明市', '南昌市', '石家庄市'
]

/** 公司名前缀（地域 + 字） */
export const COMPANY_PREFIX = [
  '云栖', '砺行', '恒瑞达', '中科智联', '明远', '启元', '天工', '光谷',
  '锐进', '丝路', '万象', '鼎新', '晟通', '知微', '泓远', '联创',
  '嘉泰', '博远', '智汇', '中衡', '锐驰', '弘毅', '元亨', '安泰',
  '嘉禾', '同方', '赛博', '领航', '拓维', '瀚海'
]

export const COMPANY_SUFFIX = [
  '智能科技有限公司', '物联网有限公司', '电子有限公司', '数据服务有限公司',
  '智慧城市科技有限公司', '工业自动化有限公司', '信息技术有限公司',
  '智能制造有限公司', '网络科技有限公司', '系统集成有限公司'
]

/** 中文人名 */
export function chineseName(): string {
  return pick(SURNAMES) + pick(GIVEN_NAMES)
}

/** 公司名 */
export function companyName(): string {
  return `${pick(CITIES).replace(/市$/, '')}${pick(COMPANY_PREFIX)}${pick(COMPANY_SUFFIX)}`
}

/** 手机号（脱敏前） */
export function phoneNumber(): string {
  return `1${pick(['3', '5', '6', '7', '8', '9'])}${String(randInt(0, 99999999)).padStart(8, '0')}`
}

/** 邮箱 */
export function emailOf(pinyin: string): string {
  return `${pinyin}@${pick(['xingyue-iot.com', 'xingyue-tech.cn', 'xy-iot.com'])}`
}

/** 区域 */
export function city(): string {
  return pick(CITIES)
}

/** IP */
export function randomIp(): string {
  return `10.${randInt(10, 60)}.${randInt(0, 255)}.${randInt(1, 254)}`
}

/** MAC */
export function randomMac(): string {
  const hex = () => randInt(0, 255).toString(16).padStart(2, '0').toUpperCase()
  return Array.from({ length: 6 }, hex).join(':')
}

/** hex 字符串 */
export function randomHex(len: number): string {
  const chars = '0123456789abcdef'
  return Array.from({ length: len }, () => chars[randInt(0, 15)]).join('')
}

/**
 * 近 N 个月内的时间戳（越接近当前越密集）
 * @param monthsBack 往前推的月数
 */
export function randomDatetimeWithin(monthsBack = 12, biasToNow = 1.8): Date {
  const now = Date.now()
  const span = monthsBack * 30 * 24 * 3600 * 1000
  // 使用幂函数让时间更靠近当前
  const r = Math.pow(rand(), biasToNow)
  const ts = now - r * span
  return new Date(ts)
}

/** 在某个时间之后随机偏移 minutes 分钟内的一个时间 */
export function offsetMinutes(base: Date | string, maxMinutes: number): Date {
  const t = new Date(base).getTime()
  return new Date(t + randInt(1, Math.max(1, maxMinutes)) * 60000)
}

/** Date -> 'YYYY-MM-DD HH:mm:ss' */
export function fmt(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(
    d.getMinutes()
  )}:${p(d.getSeconds())}`
}

/** Date -> 'YYYY-MM-DD' */
export function fmtDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** 序号补零 */
export function seq(n: number, len = 4): string {
  return String(n).padStart(len, '0')
}

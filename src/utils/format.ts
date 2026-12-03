// ============================================================
// 格式化工具
// ============================================================

/** 数字千分位 */
export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '-'
  return value.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** 百分比 */
export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '-'
  return `${value.toFixed(digits)}%`
}

/** 文件大小 */
export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const size = bytes / Math.pow(1024, i)
  return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

/** 手机号脱敏 */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '-'
  return phone.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2')
}

/** 通用字符串脱敏 */
export function maskMiddle(str: string, head = 4, tail = 4): string {
  if (!str || str.length <= head + tail) return str
  return `${str.slice(0, head)}****${str.slice(-tail)}`
}

/** 数字缩写：12.3k / 1.2w */
export function abbreviateNumber(value: number): string {
  if (value >= 100000000) return `${(value / 100000000).toFixed(1)}亿`
  if (value >= 10000) return `${(value / 10000).toFixed(1)}万`
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`
  return String(value)
}

/** 电量颜色 */
export function batteryColor(battery: number | null): string {
  if (battery === null) return 'var(--text-secondary)'
  if (battery <= 15) return 'var(--color-danger)'
  if (battery <= 35) return 'var(--color-warning)'
  return 'var(--color-success)'
}

/** 信号强度描述 */
export function signalText(signal: number | null): string {
  if (signal === null) return '-'
  if (signal >= 75) return '强'
  if (signal >= 45) return '中'
  if (signal >= 20) return '弱'
  return '极弱'
}

/** 资源使用率颜色（CPU / 内存） */
export function usageColor(value: number): string {
  if (value >= 85) return 'var(--color-danger)'
  if (value >= 65) return 'var(--color-warning)'
  return 'var(--color-success)'
}

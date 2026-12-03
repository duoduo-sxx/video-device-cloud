// ============================================================
// 日期时间工具（统一基于 dayjs）
// ============================================================
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import relativeTime from 'dayjs/plugin/relativeTime'
import duration from 'dayjs/plugin/duration'
import isBetween from 'dayjs/plugin/isBetween'

dayjs.locale('zh-cn')
dayjs.extend(relativeTime)
dayjs.extend(duration)
dayjs.extend(isBetween)

export const DATE_FORMAT = 'YYYY-MM-DD'
export const DATETIME_FORMAT = 'YYYY-MM-DD HH:mm:ss'
export const TIME_FORMAT = 'HH:mm:ss'

/** 格式化日期时间 */
export function formatDateTime(value?: string | number | Date | null, format = DATETIME_FORMAT): string {
  if (!value) return '-'
  const d = dayjs(value)
  return d.isValid() ? d.format(format) : '-'
}

/** 仅日期 */
export function formatDate(value?: string | number | Date | null): string {
  return formatDateTime(value, DATE_FORMAT)
}

/** 相对时间：3 小时前 */
export function fromNow(value?: string | number | Date | null): string {
  if (!value) return '-'
  const d = dayjs(value)
  return d.isValid() ? d.fromNow() : '-'
}

/** 两个时间差（分钟） */
export function diffMinutes(start?: string | null, end?: string | null): number {
  if (!start) return 0
  return dayjs(end || undefined).diff(dayjs(start), 'minute')
}

/** 时长格式化为「2h 15m」 */
export function formatDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return '0m'
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  if (h <= 0) return `${m}m`
  if (m <= 0) return `${h}h`
  return `${h}h ${m}m`
}

/** 秒 -> 时分秒 */
export function formatSeconds(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`
}

/** 近 N 天的日期数组 */
export function lastDays(n: number, format = 'MM-DD'): string[] {
  return Array.from({ length: n }, (_, i) => dayjs().subtract(n - 1 - i, 'day').format(format))
}

/** 近 N 个月的月份数组 */
export function lastMonths(n: number, format = 'YYYY-MM'): string[] {
  return Array.from({ length: n }, (_, i) => dayjs().subtract(n - 1 - i, 'month').format(format))
}

export { dayjs }

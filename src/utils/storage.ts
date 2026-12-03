// ============================================================
// 统一存储（桌面端打包预留：未来只需替换本文件实现）
// 业务代码禁止直接调用 localStorage
// ============================================================

const PREFIX = 'shcms_'

function realKey(key: string): string {
  return PREFIX + key
}

export const storage = {
  get<T = unknown>(key: string, defaultValue: T | null = null): T | null {
    try {
      const raw = window.localStorage.getItem(realKey(key))
      if (raw === null || raw === undefined) return defaultValue
      return JSON.parse(raw) as T
    } catch {
      return defaultValue
    }
  },

  set(key: string, value: unknown): void {
    try {
      window.localStorage.setItem(realKey(key), JSON.stringify(value))
    } catch {
      /* 忽略存储异常（隐私模式/容量上限） */
    }
  },

  remove(key: string): void {
    try {
      window.localStorage.removeItem(realKey(key))
    } catch {
      /* ignore */
    }
  },

  clear(): void {
    try {
      Object.keys(window.localStorage)
        .filter((k) => k.startsWith(PREFIX))
        .forEach((k) => window.localStorage.removeItem(k))
    } catch {
      /* ignore */
    }
  }
}

export default storage

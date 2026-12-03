// ============================================================
// Web 平台实现
// ============================================================
import type { IPlatformAdapter, SystemInfo } from './types'

function detectOs(): string {
  const ua = navigator.userAgent
  if (/Windows/i.test(ua)) return 'Windows'
  if (/Mac OS X/i.test(ua)) return 'macOS'
  if (/Android/i.test(ua)) return 'Android'
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS'
  if (/Linux/i.test(ua)) return 'Linux'
  return '未知系统'
}

function detectBrowser(): string {
  const ua = navigator.userAgent
  if (/Edg\//.test(ua)) return 'Edge'
  if (/Chrome\//.test(ua)) return 'Chrome'
  if (/Firefox\//.test(ua)) return 'Firefox'
  if (/Safari\//.test(ua)) return 'Safari'
  return '未知浏览器'
}

export const webAdapter: IPlatformAdapter = {
  platform: 'web',

  openExternal(url: string) {
    window.open(url, '_blank', 'noopener,noreferrer')
  },

  saveFile(blob: Blob, filename: string) {
    const objUrl = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = objUrl
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(objUrl)
  },

  getAppVersion() {
    return '1.0.0'
  },

  setWindowTitle(title: string) {
    document.title = title
  },

  notify(title: string, body: string) {
    if (typeof Notification === 'undefined') return
    if (Notification.permission === 'granted') {
      new Notification(title, { body })
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission().then((p) => {
        if (p === 'granted') new Notification(title, { body })
      })
    }
  },

  getSystemInfo(): SystemInfo {
    return {
      platform: 'web',
      os: detectOs(),
      browser: detectBrowser(),
      appVersion: '1.0.0',
      screen: `${window.screen.width}×${window.screen.height}`
    }
  },

  toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen()
    } else {
      document.documentElement.requestFullscreen()
    }
  }
}

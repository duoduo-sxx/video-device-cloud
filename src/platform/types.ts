// ============================================================
// 平台适配层接口定义（桌面端打包预留）
// 业务代码只依赖本接口，未来新增 electron.ts 实现即可
// ============================================================

export interface SystemInfo {
  platform: 'web' | 'electron' | 'tauri'
  os: string
  browser: string
  appVersion: string
  screen: string
}

export interface IPlatformAdapter {
  /** 平台类型 */
  readonly platform: SystemInfo['platform']

  /** 打开外部链接 */
  openExternal(url: string): void

  /** 保存文件（Web 端为下载，桌面端可弹原生保存框） */
  saveFile(blob: Blob, filename: string): void

  /** 应用版本号 */
  getAppVersion(): string

  /** 设置窗口标题 */
  setWindowTitle(title: string): void

  /** 系统通知 */
  notify(title: string, body: string): void

  /** 系统信息 */
  getSystemInfo(): SystemInfo

  /** 全屏切换 */
  toggleFullscreen(): void
}

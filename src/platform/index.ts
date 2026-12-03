// ============================================================
// 平台适配层统一出口
// 桌面端接入：新增 electron.ts 实现 IPlatformAdapter，
// 在此处按环境判断返回对应实现即可，业务代码无需改动。
// ============================================================
import type { IPlatformAdapter } from './types'
import { webAdapter } from './web'

export const platform: IPlatformAdapter = webAdapter

export type { IPlatformAdapter, SystemInfo } from './types'

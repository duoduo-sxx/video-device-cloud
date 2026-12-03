// ============================================================
// Mock 路由注册中心
// 注意：db 的导入顺序即数据初始化顺序，必须保持依赖链
// ============================================================
import type { MockHandler } from './types'

// 先触发数据集初始化（按依赖顺序）
import './db'

import { authHandlers } from './handlers/auth'
import { deviceHandlers } from './handlers/device'
import { firmwareHandlers } from './handlers/firmware'
import { terminalHandlers } from './handlers/terminal'
import { testHandlers } from './handlers/test'
import { serviceHandlers } from './handlers/service'
import { customerHandlers } from './handlers/customer'
import { dashboardHandlers } from './handlers/dashboard'
import { analysisHandlers } from './handlers/analysis'
import { systemHandlers } from './handlers/system'

/** 全部 Mock 路由 */
export const mockRoutes: MockHandler[] = [
  ...authHandlers,
  ...dashboardHandlers,
  ...deviceHandlers,
  ...firmwareHandlers,
  ...terminalHandlers,
  ...testHandlers,
  ...serviceHandlers,
  ...customerHandlers,
  ...analysisHandlers,
  ...systemHandlers
]

/** 开发期打印已注册接口数量 */
// eslint-disable-next-line no-console
console.info(`[Mock] 已注册 ${mockRoutes.length} 个 Mock 接口，数据全部由前端本地生成`)

export type { MockHandler, MockContext } from './types'

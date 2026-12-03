// ============================================================
// API 层统一出口
// ============================================================
export { authApi, dashboardApi } from './auth'
export type { LoginResult, ProfileResult, DemoAccount } from './auth'

export {
  deviceApi, deviceGroupApi, deviceTagApi, configApi, firmwareApi, otaApi
} from './asset'

export { terminalApi, compatApi, testApi } from './compat'
export type { MatrixResult, MatrixCellDto } from './compat'

export {
  workorderApi, slaApi, remoteApi, knowledgeApi,
  customerApi, outletApi, engineerApi
} from './service'

export { analysisApi, systemApi } from './system'

export { get, post, put, del, getPage, request, TOKEN_KEY } from '../request'

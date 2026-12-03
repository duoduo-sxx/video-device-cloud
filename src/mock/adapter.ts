// ============================================================
// Axios 自定义 Adapter —— 拦截全部请求并交给 Mock 处理
// 不使用 Service Worker / 本地 server，保证桌面端 file:// 下可用
// ============================================================
import type { AxiosAdapter, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { mockRoutes } from './index'
import type { MockHandler } from './types'

const MOCK_DELAY_MIN = Number(import.meta.env.VITE_MOCK_DELAY || 200)
const MOCK_DELAY_MAX = MOCK_DELAY_MIN + 380
const MOCK_ERROR_RATE = Number(import.meta.env.VITE_MOCK_ERROR_RATE || 0)

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function randomDelay(): number {
  return Math.floor(Math.random() * (MOCK_DELAY_MAX - MOCK_DELAY_MIN + 1)) + MOCK_DELAY_MIN
}

interface MatchedRoute {
  route: MockHandler
  params: Record<string, string>
}

/** 将 /devices/:id 与 /devices/DEV-0001 匹配；静态段优先于参数段 */
function matchRoute(method: string, path: string): MatchedRoute | null {
  const cleanPath = path.split('?')[0].replace(/\/+$/, '') || '/'
  const segments = cleanPath.split('/').filter(Boolean)

  let best: MatchedRoute | null = null
  let bestScore = -1

  for (const route of mockRoutes) {
    if (route.method !== method) continue
    const routeSegments = route.url.split('/').filter(Boolean)
    if (routeSegments.length !== segments.length) continue

    const params: Record<string, string> = {}
    let matched = true
    let score = 0
    for (let i = 0; i < routeSegments.length; i++) {
      const rs = routeSegments[i]
      if (rs.startsWith(':')) {
        params[rs.slice(1)] = decodeURIComponent(segments[i])
      } else if (rs === segments[i]) {
        score += 10
      } else {
        matched = false
        break
      }
    }
    if (matched && score > bestScore) {
      bestScore = score
      best = { route, params }
    }
  }
  return best
}

function parseQuery(url: string): Record<string, unknown> {
  const idx = url.indexOf('?')
  if (idx === -1) return {}
  const search = new URLSearchParams(url.slice(idx + 1))
  const result: Record<string, unknown> = {}
  search.forEach((value, key) => {
    if (key.endsWith('[]')) {
      const k = key.slice(0, -2)
      const arr = (result[k] as string[]) || []
      arr.push(value)
      result[k] = arr
    } else if (result[key] !== undefined) {
      result[key] = Array.isArray(result[key]) ? [...(result[key] as string[]), value] : [result[key], value]
    } else {
      result[key] = value
    }
  })
  return result
}

function parseBody(data: unknown): Record<string, unknown> {
  if (!data) return {}
  if (typeof data === 'string') {
    try {
      return JSON.parse(data)
    } catch {
      return {}
    }
  }
  if (typeof data === 'object') return data as Record<string, unknown>
  return {}
}

/** 构建成功响应 */
function buildResponse<T>(config: InternalAxiosRequestConfig, data: unknown, code = 200, message = 'ok'): AxiosResponse {
  return {
    data: { code, message, data },
    status: code === 200 ? 200 : code,
    statusText: message,
    headers: {},
    config,
    request: {}
  }
}

/** 真正的 Mock Adapter */
export const mockAdapter: AxiosAdapter = async (config: AxiosRequestConfig) => {
  const internalConfig = config as InternalAxiosRequestConfig
  const method = (config.method || 'get').toUpperCase()
  const base = config.baseURL || ''
  // ⚠️ 匹配键必须使用「相对 baseURL 的路径」：
  // 所有 Mock 处理器均以 '/auth/login' 这种相对路径注册，
  // 而 axios 实例的 baseURL 为 '/api'。若用 base + url 去匹配，
  // 路径会变成 '/api/auth/login'（多一段），导致全部接口 404。
  const url = config.url || ''
  const fullPath = `${base}${url}`

  await delay(randomDelay())

  // 模拟偶发服务异常
  if (MOCK_ERROR_RATE > 0 && Math.random() < MOCK_ERROR_RATE) {
    return buildResponse(internalConfig, null, 500, '服务暂时不可用，请稍后重试')
  }

  const matched = matchRoute(method, url)

  if (!matched) {
    // 未命中的接口返回明确的开发期提示，便于排查
    // eslint-disable-next-line no-console
    console.warn(`[Mock] 未匹配到接口: ${method} ${fullPath}`)
    return buildResponse(internalConfig, null, 404, `Mock 接口未定义: ${method} ${fullPath}`)
  }

  const ctx = {
    params: matched.params,
    query: {
      ...parseQuery(url),
      ...((config.params as Record<string, unknown>) || {})
    },
    body: parseBody(config.data)
  }

  try {
    const result = await matched.route.handler(ctx)
    return buildResponse(internalConfig, result)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Mock 处理异常'
    // eslint-disable-next-line no-console
    console.error('[Mock] 处理异常:', err)
    return buildResponse(internalConfig, null, 500, msg)
  }
}

export default mockAdapter

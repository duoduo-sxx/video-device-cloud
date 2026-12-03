// ============================================================
// Axios 实例与统一请求封装
// 所有请求由 mockAdapter 拦截，不产生真实网络调用
// ============================================================
import axios, { type AxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'
import { mockAdapter } from '@/mock/adapter'
import { storage } from '@/utils/storage'
import type { ApiResponse, PageResult } from '@/types/models'

export const TOKEN_KEY = 'access_token'

const service = axios.create({
  baseURL: '/api',
  timeout: 20000,
  adapter: mockAdapter
})

// 请求拦截：注入 token
service.interceptors.request.use(
  (config) => {
    const token = storage.get<string>(TOKEN_KEY)
    if (token) {
      config.headers = config.headers || {}
      config.headers['X-Token'] = token
    }
    return config
  },
  (error) => Promise.reject(error)
)

// 响应拦截：统一处理业务码（成功时直接解包 data，因此返回类型放宽为 any）
service.interceptors.response.use(
  (response): any => {
    const payload = response.data as ApiResponse<unknown>
    if (payload && typeof payload === 'object' && 'code' in payload) {
      if (payload.code === 200) return payload.data
      if (payload.code === 401) {
        storage.remove(TOKEN_KEY)
        ElMessage.error(payload.message || '登录状态已失效，请重新登录')
        window.location.hash = '#/login'
        return Promise.reject(new Error(payload.message))
      }
      ElMessage.error(payload.message || '请求失败')
      return Promise.reject(new Error(payload.message))
    }
    return payload
  },
  (error) => {
    ElMessage.error(error?.message || '网络异常，请稍后重试')
    return Promise.reject(error)
  }
)

/** 通用请求方法：直接拿到 data */
export function request<T = unknown>(config: AxiosRequestConfig): Promise<T> {
  return service.request(config) as unknown as Promise<T>
}

export function get<T = unknown>(url: string, params?: Record<string, unknown>): Promise<T> {
  return request<T>({ method: 'GET', url, params })
}

export function post<T = unknown>(url: string, data?: Record<string, unknown>): Promise<T> {
  return request<T>({ method: 'POST', url, data })
}

export function put<T = unknown>(url: string, data?: Record<string, unknown>): Promise<T> {
  return request<T>({ method: 'PUT', url, data })
}

export function del<T = unknown>(url: string, data?: Record<string, unknown>): Promise<T> {
  return request<T>({ method: 'DELETE', url, data })
}

/** 分页列表快捷方法 */
export function getPage<T = unknown>(url: string, params?: Record<string, unknown>): Promise<PageResult<T>> {
  return get<PageResult<T>>(url, params)
}

export default service

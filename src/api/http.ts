import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { refreshAndPersistTokens } from '@/api/refreshToken'
import { isShineUnauthorized, type ShineApiResponse } from '@/api/shine'
import { resolveContentLanguage } from '@/i18n/locale-options'
import { loadRuntimeConfig } from '@/utils/runtimeConfig'
import { clearTokens, getToken } from '@/utils/token'

/** 构建期默认；可被 dist/runtime-config.json 在启动时覆盖 */
const bakedBaseURL = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '') || '/api'

export type HttpRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean
  /** 不附加 Bearer，且不触发 401 刷新/跳转登录 */
  skipAuth?: boolean
  skipAuthRefresh?: boolean
}

/** 请求附加选项（用于 postForm 等封装） */
export type HttpRequestOptions = Pick<HttpRequestConfig, 'skipAuth' | 'skipAuthRefresh'>

export const http = axios.create({
  baseURL: bakedBaseURL,
  timeout: 15000,
})

export function getHttpBaseURL(): string {
  return http.defaults.baseURL || bakedBaseURL
}

/**
 * 启动时调用：若存在 runtime-config.json 且含 baseURL，则覆盖构建期 VITE_API_BASE。
 * 典型本地场景：npm run preview 时指向 http://localhost:5173/api，复用 vite 开发代理。
 */
export async function initHttpFromRuntimeConfig(): Promise<string> {
  const runtime = await loadRuntimeConfig()
  if (runtime?.baseURL) {
    http.defaults.baseURL = runtime.baseURL
    console.info('[http] baseURL from runtime-config.json:', runtime.baseURL)
    return runtime.baseURL
  }
  return bakedBaseURL
}

let refreshPromise: Promise<string | null> | null = null

function toUnauthorizedError(res: AxiosResponse): AxiosError {
  const err = new AxiosError(
    (res.data as ShineApiResponse<unknown>)?.message || 'Unauthorized',
    AxiosError.ERR_BAD_REQUEST,
    res.config,
    res.request,
    res,
  )
  ;(err as AxiosError & { response: AxiosResponse }).response = { ...res, status: 401 }
  return err
}

function shouldTryRefresh(error: AxiosError, config?: HttpRequestConfig): config is HttpRequestConfig {
  if (!config || config._retry || config.skipAuth || config.skipAuthRefresh) return false
  if (error.response?.status === 401) return true
  if (isShineUnauthorized(error.response?.data)) return true
  return false
}

function applyContentLanguageHeader(config: InternalAxiosRequestConfig) {
  const lang = resolveContentLanguage()
  if (typeof config.headers.set === 'function') {
    config.headers.set('content-language', lang)
  } else {
    ;(config.headers as Record<string, string>)['content-language'] = lang
  }
}

http.interceptors.request.use((config) => {
  applyContentLanguageHeader(config)
  const cfg = config as HttpRequestConfig
  if (cfg.skipAuth) {
    delete config.headers.Authorization
    return config
  }
  const t = getToken()
  if (t) {
    config.headers.Authorization = `Bearer ${t}`
  }
  return config
})

http.interceptors.response.use(
  (res) => {
    if (isShineUnauthorized(res.data)) {
      return Promise.reject(toUnauthorizedError(res))
    }
    return res
  },
  async (error: AxiosError) => {
    const original = error.config as HttpRequestConfig | undefined

    if (shouldTryRefresh(error, original)) {
      original._retry = true
      refreshPromise ??= refreshAndPersistTokens().finally(() => {
        refreshPromise = null
      })
      const newAccess = await refreshPromise
      if (newAccess) {
        original.headers.Authorization = `Bearer ${newAccess}`
        return http(original)
      }
      clearTokens()
      const redirect = encodeURIComponent(window.location.pathname + window.location.search)
      window.location.href = `/login?redirect=${redirect}`
    }
    return Promise.reject(error)
  },
)

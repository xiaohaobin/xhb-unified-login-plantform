import { ApiBusinessError } from '@/utils/apiError'

export interface ShineApiResponse<T> {
  code: number
  message: string
  data: T | null
  level?: number
}

export function assertShineOk<T>(body: ShineApiResponse<T>, fallback = '请求失败'): T {
  if (body.code !== 200 || body.data == null) {
    throw new ApiBusinessError(body.message || fallback, body.code)
  }
  return body.data
}

export function isShineUnauthorized(data: unknown): boolean {
  return !!data && typeof data === 'object' && 'code' in data && (data as ShineApiResponse<unknown>).code === 401
}

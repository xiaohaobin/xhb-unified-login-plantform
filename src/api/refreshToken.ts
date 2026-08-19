import axios from 'axios'
import { assertShineOk, type ShineApiResponse } from '@/api/shine'
import { resolveContentLanguage } from '@/i18n/locale-options'
import { getRefreshToken, getToken, setTokens } from '@/utils/token'

const baseURL = import.meta.env.VITE_API_BASE || '/api'

export interface ShineRefreshTokenData {
  token: string
  refreshToken?: string
}

/**
 * 刷新 access token
 * POST /shine-user/refreshToken
 * Content-Type: application/x-www-form-urlencoded
 * Authorization: Bearer {当前 accessToken}
 * Body: token={refreshToken}
 */
export async function refreshTokenApi(
  accessToken?: string | null,
  refreshToken?: string | null,
): Promise<ShineRefreshTokenData> {
  const access = accessToken ?? getToken()
  const refresh = refreshToken ?? getRefreshToken()
  if (!access || !refresh) {
    throw new Error('缺少 accessToken 或 refreshToken')
  }

  if (import.meta.env.VITE_USE_MOCK === 'true') {
    return { token: access, refreshToken: refresh }
  }

  const body = new URLSearchParams()
  body.set('token', refresh)

  const { data: res } = await axios.post<ShineApiResponse<ShineRefreshTokenData>>(
    `${baseURL}/shine-user/refreshToken`,
    body,
    {
      headers: {
        Authorization: `Bearer ${access}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'content-language': resolveContentLanguage(),
      },
      timeout: 15000,
    },
  )

  return assertShineOk(res, '刷新登录状态失败')
}

/** 调用刷新接口并写入 localStorage，失败返回 null */
export async function refreshAndPersistTokens(): Promise<string | null> {
  const prevRefresh = getRefreshToken()
  try {
    const data = await refreshTokenApi()
    if (!data.token) return null
    setTokens(data.token, data.refreshToken ?? prevRefresh ?? undefined)
    return data.token
  } catch {
    return null
  }
}

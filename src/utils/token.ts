const TOKEN_KEY = 'ulp_access_token'
const REFRESH_KEY = 'ulp_refresh_token'
const DISPLAY_KEY = 'ulp_display_name'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setTokens(access: string, refresh?: string | null, displayName?: string | null) {
  localStorage.setItem(TOKEN_KEY, access)
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh)
  if (displayName) localStorage.setItem(DISPLAY_KEY, displayName)
}

export function clearTokens() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem(DISPLAY_KEY)
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY)
}

export function getDisplayName(): string | null {
  return localStorage.getItem(DISPLAY_KEY)
}

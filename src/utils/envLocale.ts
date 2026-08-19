import {
  type AppLocale,
  localeFromCookieKey,
  normalizeAppLocale,
  LOCALE_OPTIONS,
} from '@/i18n/locale-options'

const COOKIE_LANGUAGE = 'language'

function readCookie(name: string): string | null {
  const hit = document.cookie.split(';').map(c => c.trim()).find(c => c.startsWith(`${name}=`))
  if (!hit) return null
  return decodeURIComponent(hit.slice(name.length + 1))
}

function localeFromNavigator(): AppLocale {
  const nav = (navigator.language || '').toLowerCase()
  if (nav.startsWith('zh-tw') || nav.startsWith('zh-hk') || nav.startsWith('zh-mo')) return 'zh-TW'
  if (nav.startsWith('zh')) return 'zh-CN'
  if (nav.startsWith('pt-br') || nav === 'pt_br') return 'pt-BR'

  const hit = LOCALE_OPTIONS.find(opt => {
    const code = opt.value.toLowerCase()
    return nav === code || nav.startsWith(`${code}-`)
  })
  return hit?.value ?? 'en'
}

/** 未登录：按需求优先级解析默认语言 */
export function resolveGuestLocale(): AppLocale {
  const fromCookie = localeFromCookieKey(readCookie(COOKIE_LANGUAGE))
  if (fromCookie) return fromCookie

  const region = import.meta.env.VITE_APP_REGION?.toLowerCase()
  // 与登录页区域下拉一致：cn → 简体；global / australia → 英文
  if (region === 'global' || region === 'australia') return 'en'
  if (region === 'cn') return 'zh-CN'

  return localeFromNavigator()
}

export function applyUrlLanguageParam(): AppLocale | null {
  const q = new URLSearchParams(window.location.search).get('language')
  if (!q) return null
  const fromKey = localeFromCookieKey(q)
  if (fromKey) return fromKey
  const normalized = normalizeAppLocale(q)
  if (normalized) return normalized
  return null
}

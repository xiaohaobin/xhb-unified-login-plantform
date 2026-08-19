/** 语言下拉选项（与翻译平台 / 后端 cookie key 对齐） */
export const LOCALE_OPTIONS = [
  { value: 'zh-CN', cookie: 'zh', label: '简体中文', elementPlus: 'zh-cn' },
  { value: 'zh-TW', cookie: 'zh_TW', label: '繁體中文', elementPlus: 'zh-tw' },
  { value: 'en', cookie: 'en', label: 'English', elementPlus: 'en' },
  { value: 'it', cookie: 'it', label: 'Italiano', elementPlus: 'it' },
  { value: 'pl', cookie: 'pl', label: 'Polish', elementPlus: 'pl' },
  { value: 'pt', cookie: 'pt', label: 'Português', elementPlus: 'pt' },
  { value: 'de', cookie: 'de', label: 'German', elementPlus: 'de' },
  { value: 'cs', cookie: 'cs', label: 'Česky', elementPlus: 'cs' },
  { value: 'fr', cookie: 'fr', label: 'Français', elementPlus: 'fr' },
  { value: 'ja', cookie: 'ja', label: '日本語', elementPlus: 'ja' },
  { value: 'nl', cookie: 'nl', label: 'Nederland', elementPlus: 'nl' },
  { value: 'tr', cookie: 'tr', label: 'Türkçe', elementPlus: 'tr' },
  { value: 'el', cookie: 'el', label: 'Greek', elementPlus: 'el' },
  { value: 'es', cookie: 'es', label: 'Español', elementPlus: 'es' },
  { value: 'vi', cookie: 'vi', label: 'Vietnamese', elementPlus: 'vi' },
  { value: 'ko', cookie: 'ko', label: '한국어', elementPlus: 'ko' },
  { value: 'th', cookie: 'th', label: 'ไทย', elementPlus: 'th' },
  { value: 'ro', cookie: 'ro', label: 'Română', elementPlus: 'ro' },
  { value: 'hu', cookie: 'hu', label: 'Magyar', elementPlus: 'hu' },
  { value: 'sv', cookie: 'sv', label: 'Svenska', elementPlus: 'sv' },
  { value: 'no', cookie: 'no', label: 'norsk', elementPlus: 'no' },
  { value: 'fi', cookie: 'fi', label: 'suomi', elementPlus: 'fi' },
  { value: 'uk', cookie: 'uk', label: 'українська', elementPlus: 'uk' },
  { value: 'pt-BR', cookie: 'pt_BR', label: 'Português brasileiro', elementPlus: 'pt-br' },
  { value: 'da', cookie: 'da', label: 'Dansk', elementPlus: 'da' },
] as const

export type AppLocale = (typeof LOCALE_OPTIONS)[number]['value']

export const LOCALE_VALUES: AppLocale[] = LOCALE_OPTIONS.map(o => o.value)

const cookieToLocale = new Map<string, AppLocale>()
for (const opt of LOCALE_OPTIONS) {
  cookieToLocale.set(opt.cookie, opt.value)
}
/** 兼容历史 cookie / 存储：cn、zh、zh-CN → zh-CN */
cookieToLocale.set('cn', 'zh-CN')
cookieToLocale.set('zh-CN', 'zh-CN')
cookieToLocale.set('zh', 'zh-CN')

export function isAppLocale(value: string | null | undefined): value is AppLocale {
  return value != null && (LOCALE_VALUES as readonly string[]).includes(value)
}

/** 兼容曾写入的 zh / cn → zh-CN */
export function normalizeAppLocale(value: string | null | undefined): AppLocale | null {
  if (!value) return null
  if (value === 'zh' || value === 'cn') return 'zh-CN'
  return isAppLocale(value) ? value : null
}

export function localeFromCookieKey(key: string | null | undefined): AppLocale | null {
  if (!key) return null
  const direct = cookieToLocale.get(key)
  if (direct) return direct
  const lower = key.toLowerCase()
  if (lower === 'zh-cn') return 'zh-CN'
  if (lower === 'zh-tw') return 'zh-TW'
  if (lower === 'pt-br' || lower === 'pt_br') return 'pt-BR'
  return cookieToLocale.get(key) ?? null
}

export function mapLocaleToCookie(lang: AppLocale): string {
  return LOCALE_OPTIONS.find(o => o.value === lang)?.cookie ?? 'en'
}

export function localeOptionByValue(value: AppLocale) {
  return LOCALE_OPTIONS.find(o => o.value === value)
}

export function readDocumentAppLocale(): AppLocale {
  const attr = document.documentElement.getAttribute('lang')
  return normalizeAppLocale(attr) ?? 'en'
}

const STORAGE_LOCALE = 'ulp_locale'

/** 接口请求头 content-language（后端 cookie 格式，如 zh、en） */
export function resolveContentLanguage(): string {
  const locale =
    normalizeAppLocale(document.documentElement.getAttribute('lang')) ??
    normalizeAppLocale(localStorage.getItem(STORAGE_LOCALE)) ??
    'en'
  return mapLocaleToCookie(locale)
}

/** 工商储 enterTransit 仅支持 cn / en */
export function mapLocaleToGrominderLang(lang: AppLocale): 'cn' | 'en' {
  if (lang === 'zh-CN' || lang === 'zh-TW') return 'cn'
  return 'en'
}

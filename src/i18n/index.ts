import { createI18n } from 'vue-i18n'
import type zhCN from '@/locales/zh-CN.json'
import {
  type AppLocale,
  isAppLocale,
  localeFromCookieKey,
  mapLocaleToCookie,
  mapLocaleToGrominderLang,
  readDocumentAppLocale,
  normalizeAppLocale,
  resolveContentLanguage,
  LOCALE_OPTIONS,
  LOCALE_VALUES,
} from './locale-options'

export type { AppLocale }
export {
  isAppLocale,
  localeFromCookieKey,
  mapLocaleToCookie,
  mapLocaleToGrominderLang,
  readDocumentAppLocale,
  normalizeAppLocale,
  resolveContentLanguage,
  LOCALE_OPTIONS,
  LOCALE_VALUES,
}

type LocaleMessages = typeof zhCN

/**
 * vue-i18n 消息语法中 @ 表示 linked message，{ } 表示插值。
 * 字面量须写成 {'@'} / {'{'} / {'}'}（见 @intlify/message-compiler）。
 */
export function escapeVueI18nMessageLiterals(text: string): string {
  if (!text || !/[@{}]/.test(text)) return text
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const literal = text.slice(i).match(/^\{'[@{}]'\}/)
    if (literal) {
      out += literal[0]
      i += literal[0].length - 1
      continue
    }
    const ch = text[i]
    if (ch === '@' || ch === '{' || ch === '}') {
      out += `{'${ch}'}`
      continue
    }
    out += ch
  }
  return out
}

function escapeMessagesDeep<T>(value: T): T {
  if (typeof value === 'string') {
    return escapeVueI18nMessageLiterals(value) as T
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const next: Record<string, unknown> = {}
    for (const [key, nested] of Object.entries(value)) {
      next[key] = escapeMessagesDeep(nested)
    }
    return next as T
  }
  return value
}

/** 翻译平台拉取产物：src/locales/<locale>.json */
const localeModules = import.meta.glob('../locales/*.json', { eager: true }) as Record<
  string,
  { default: LocaleMessages }
>

function buildMessagesFromGlob(): Record<string, LocaleMessages> {
  const messages: Record<string, LocaleMessages> = {}
  for (const [filePath, mod] of Object.entries(localeModules)) {
    const match = filePath.match(/\/([^/]+)\.json$/)
    if (!match) continue
    messages[match[1]] = escapeMessagesDeep(mod.default)
  }
  return messages
}

const messages = buildMessagesFromGlob()

if (!messages['zh-CN'] || !messages.en) {
  console.warn(
    '[i18n] 缺少 zh-CN 或 en 语言包，请执行 npm run i18n:fetch。已加载:',
    Object.keys(messages).join(', ') || '(无)',
  )
}

export const i18n = createI18n({
  legacy: false,
  locale: 'zh-CN',
  fallbackLocale: 'en',
  messages,
})

export function setDocumentLang(lang: AppLocale) {
  document.documentElement.setAttribute('lang', lang)
}

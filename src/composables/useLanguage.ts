import { useI18n } from 'vue-i18n'
import { watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { mapLocaleToCookie, normalizeAppLocale, setDocumentLang, type AppLocale } from '@/i18n'
import { getToken } from '@/utils/token'

const STORAGE_LOCALE = 'ulp_locale'

export function useLanguage() {
  const { locale, t } = useI18n()
  const auth = useAuthStore()

  function readStored(): AppLocale | null {
    const v = localStorage.getItem(STORAGE_LOCALE)
    return normalizeAppLocale(v)
  }

  function setGuestLocale(lang: AppLocale) {
    const normalized = normalizeAppLocale(lang) ?? lang
    locale.value = normalized
    setDocumentLang(normalized)
    localStorage.setItem(STORAGE_LOCALE, normalized)
    const c = mapLocaleToCookie(normalized)
    document.cookie = `language=${encodeURIComponent(c)};path=/;max-age=31536000`

    if (getToken()) {
      void auth.updateLanguage(normalized).catch((err) => {
        console.warn('[i18n] 同步用户语言失败', err)
      })
    }
  }

  function initGuestFromEnv(urlOverride: AppLocale | null, envDefault: AppLocale) {
    const stored = readStored()
    const next = urlOverride ?? stored ?? envDefault
    setGuestLocale(next)
  }

  watch(
    () => locale.value,
    (v) => {
      setDocumentLang(v as AppLocale)
    },
  )

  return {
    t,
    locale,
    readStored,
    setGuestLocale,
    initGuestFromEnv,
    STORAGE_LOCALE,
  }
}

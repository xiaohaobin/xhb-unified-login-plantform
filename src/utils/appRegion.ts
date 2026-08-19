import type { AppLocale } from '@/i18n/locale-options'

/** 登录页顶部「服务器/国家」选择，与 localStorage `ulp_country` 一致 */
export type AppRegion = 'cn' | 'global' | 'australia'

export const APP_REGION_STORAGE_KEY = 'ulp_country'

export function isAppRegion(value: string | null | undefined): value is AppRegion {
  return value === 'cn' || value === 'global' || value === 'australia'
}

/** 同步用户扩展信息时的 country 字段（无后端返回值时按服务器选择推断） */
export function appRegionToCountryCode(region: AppRegion): string {
  if (region === 'cn') return 'CN'
  if (region === 'australia') return 'AU'
  return 'US'
}

/** 服务器 → 界面语言：中国 → 简体中文，全球/澳洲 → English */
export function appRegionToLocale(region: AppRegion): AppLocale {
  return region === 'cn' ? 'zh-CN' : 'en'
}

export function readStoredAppRegion(): AppRegion {
  try {
    const v = localStorage.getItem(APP_REGION_STORAGE_KEY)
    if (isAppRegion(v)) return v
  } catch {
    /* ignore */
  }
  const region = import.meta.env.VITE_APP_REGION?.toLowerCase()
  // 与登录页区域下拉一致：cn | global | australia
  if (region === 'global') return 'global'
  if (region === 'australia') return 'australia'
  return 'cn'
}

/** 工商储 enterTransit 的 jump 参数：目标 Shine Server 等系统地址 */
export function resolveCommercialJumpUrl(region?: AppRegion): string {
  const r = region ?? readStoredAppRegion()
  let raw = ''
  if (r === 'global') {
    raw = import.meta.env.VITE_COMMERCIAL_JUMP_GLOBAL ?? ''
  } else if (r === 'australia') {
    raw = import.meta.env.VITE_COMMERCIAL_JUMP_AUSTRALIA ?? ''
  } else {
    raw = import.meta.env.VITE_COMMERCIAL_JUMP_CN ?? ''
  }
  const trimmed = raw.trim()
  if (!trimmed) return ''
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`
}

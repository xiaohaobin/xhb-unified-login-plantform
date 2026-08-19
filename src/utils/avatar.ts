import defaultAvatar from '@/assets/plantList/avatar.png'

/** 将 userExpand.avatar 转为可展示的地址；无值时返回默认头像 */
export function resolveUserAvatarUrl(avatar?: string | null): string {
  const raw = avatar?.trim()
  if (!raw) return defaultAvatar
  if (/^https?:\/\//i.test(raw) || raw.startsWith('data:')) return raw
  const base = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '')
  return raw.startsWith('/') ? `${base}${raw}` : `${base}/${raw}`
}

export { defaultAvatar }

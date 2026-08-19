/** 运行时可选配置（部署后可放在静态根目录，无需重新打包） */
export interface RuntimeConfig {
  /** 覆盖 Axios baseURL，例如本地 preview 共用 dev 代理：http://localhost:5173/api */
  baseURL?: string
}

function resolveRuntimeConfigUrl(): string {
  const base = import.meta.env.BASE_URL || '/'
  return new URL('runtime-config.json', new URL(base, window.location.origin)).href
}

/**
 * 读取 dist（或 public）根目录的 runtime-config.json。
 * 404 / 解析失败时返回 null，调用方继续使用构建期 VITE_API_BASE。
 */
export async function loadRuntimeConfig(): Promise<RuntimeConfig | null> {
  try {
    const res = await fetch(resolveRuntimeConfigUrl(), { cache: 'no-store' })
    if (!res.ok) return null
    const data = (await res.json()) as unknown
    if (!data || typeof data !== 'object') return null
    const baseURL = (data as RuntimeConfig).baseURL
    if (typeof baseURL !== 'string' || !baseURL.trim()) return null
    return { baseURL: baseURL.trim().replace(/\/$/, '') }
  } catch {
    return null
  }
}

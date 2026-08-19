/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 部署区域默认值：与登录页下拉一致（cn | global | australia） */
  readonly VITE_APP_REGION: string
  /** API 前缀，默认 /api */
  readonly VITE_API_BASE: string
  /** Server 子系统基址（新建电站、总览跳转） */
  readonly VITE_SERVER_ORIGIN: string
  /** @deprecated 工商储已改同域 /shine-industry-iot，一般无需配置 */
  readonly VITE_GROMINDER_ORIGIN?: string
  /** 户用测试环境 SSO 基址（如 http://20.6.1.221），配置后户用新建/详情跳转 SSO */
  readonly VITE_RESIDENTIAL_SSO_ORIGIN: string
  /** 工商储 jump：全球 Server 地址 */
  readonly VITE_COMMERCIAL_JUMP_GLOBAL: string
  /** 工商储 jump：中国 Server 地址（待定可留空） */
  readonly VITE_COMMERCIAL_JUMP_CN: string
  /** 工商储 jump：澳洲 Server 地址（待定可留空） */
  readonly VITE_COMMERCIAL_JUMP_AUSTRALIA: string
  /** 无后端联调时启用内置 Mock */
  readonly VITE_USE_MOCK: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

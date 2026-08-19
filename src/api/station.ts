import { checkUserExpandExistsApi, remoteRegisterUserApi } from '@/api/auth'
import type { PagedStations, StationKind } from '@/types/station'
import {
  fetchPlantsBySystemApi,
  mapPlantToStationCard,
  PLANT_SYS_ID_COMMERCIAL,
  PLANT_SYS_ID_RESIDENTIAL,
} from '@/api/plant'
import { getDisplayName, getToken } from '@/utils/token'
import { mapLocaleToCookie, mapLocaleToGrominderLang, readDocumentAppLocale } from '@/i18n'
import { resolveCommercialJumpUrl } from '@/utils/appRegion'

export interface FetchStationsParams {
  page: number
  pageSize: number
  accountName: string
  keyword?: string
  kind: StationKind
}

/** 跳转工商储（GroMinder）时携带的登录上下文 */
export interface StationJumpContext {
  loginName?: string
  userId?: string | number
}

function resolveLang(): string {
  return mapLocaleToCookie(readDocumentAppLocale())
}

function resolveGrominderLang(): 'cn' | 'en' {
  return mapLocaleToGrominderLang(readDocumentAppLocale())
}

/** 户用测试环境 SSO 基址（如 http://20.6.1.221），配置后户用新建/详情走 SSO */
function residentialSsoOrigin(): string {
  return import.meta.env.VITE_RESIDENTIAL_SSO_ORIGIN?.replace(/\/$/, '') ?? ''
}

export function useResidentialSsoJump(): boolean {
  return !!residentialSsoOrigin()
}

function resolveResidentialUserName(explicit?: string): string {
  return explicit?.trim() || getDisplayName()?.trim() || ''
}

/**
 * 户用 SSO
 * serverTemporaryToken：登录接口返回的 token（ulp_access_token）
 * @example .../#/sso?serverTemporaryToken=...&userName=...&language=zh&from=tongyi&jump=...&openAddPlant=1
 * @example .../#/sso?serverTemporaryToken=...&userName=...&language=zh&from=tongyi&jump=...&plantId=xx
 */
export function buildResidentialSsoUrl(options: {
  plantId?: string
  openAddPlant?: boolean
  userName?: string
  /** 目标 Server 地址，与工商储 enterTransit 的 jump 一致 */
  jump?: string
}): string {
  const base = residentialSsoOrigin()
  if (!base) return ''

  const q = new URLSearchParams()
  const loginToken = getToken()
  const userName = resolveResidentialUserName(options.userName)
  if (loginToken) q.set('serverTemporaryToken', loginToken)
  if (userName) q.set('userName', userName)
  q.set('language', resolveLang())
  q.set('from', 'tongyi')
  const jump = options.jump ?? resolveCommercialJumpUrl()
  if (jump) q.set('jump', jump)
  if (options.openAddPlant) q.set('openAddPlant', '1')
  if (options.plantId) q.set('plantId', options.plantId)

  return `${base}/#/sso?${q.toString()}`
}

export function sysIdForKind(kind: StationKind): number {
  return kind === 'residential' ? PLANT_SYS_ID_RESIDENTIAL : PLANT_SYS_ID_COMMERCIAL
}

/**
 * 新增电站：先检查子系统账号，不存在则 remote 注册，成功后跳转
 */
export async function openAddStation(
  kind: StationKind,
  accountName: string,
  ctx?: StationJumpContext,
): Promise<void> {
  const name = accountName.trim()
  if (!name) throw new Error('missing account name')

  const sysId = sysIdForKind(kind)
  const exists = await checkUserExpandExistsApi(name, sysId)
  if (!exists) {
    await remoteRegisterUserApi({ accountName: name, sysId })
  }

  const url = buildNewStationUrl(kind, { ...ctx, loginName: ctx?.loginName ?? name })
  if (!url) throw new Error('missing jump url')
  console.log('[station] 新增电站跳转地址:', url)
  window.open(url, '_blank', 'noopener')
}

async function fetchStationsByKind(params: FetchStationsParams): Promise<PagedStations> {
  const sysId = sysIdForKind(params.kind)
  const page = await fetchPlantsBySystemApi({
    current: params.page,
    size: params.pageSize,
    accountName: params.accountName,
    sysId,
    plantName: params.keyword?.trim() ?? '',
  })

  const items = page.records.map((raw) => mapPlantToStationCard(raw, sysId))

  const apiHasMore =
    page.pages != null
      ? page.current < page.pages
      : page.current * page.size < page.total

  return {
    items,
    total: page.statusCounts.all || page.total,
    page: params.page,
    pageSize: params.pageSize,
    hasMore: apiHasMore,
    statusCounts: page.statusCounts,
  }
}

/** 瑞储云（工商储）enterTransit：与统一平台同域，由网关转发 /shine-industry-iot */
const COMMERCIAL_IOT_BASE = '/shine-industry-iot'

/**
 * 工商储系统 enterTransit 跳转
 * @example /shine-industry-iot/#/enterTransit?from=tongyi&accountName={token}&plantId=&loginName=...&userId=...&lang=cn&target=0&jump=...
 * - accountName: accessToken
 * - jump: 目标 Server 地址（VITE_COMMERCIAL_JUMP_*）
 * - target: 1 新建电站，0 进入已有电站
 */
export function buildGrominderEnterTransitUrl(options: {
  target: 0 | 1
  plantId?: string
  loginName?: string
  userId?: string | number
  lang?: 'cn' | 'en'
  jump?: string
}): string {
  const q = new URLSearchParams({
    from: 'tongyi',
    accountName: getToken() || '',
    plantId: options.plantId ?? '',
    loginName: options.loginName ?? getDisplayName() ?? '',
    userId: options.userId != null && options.userId !== '' ? String(options.userId) : '',
    lang: options.lang ?? resolveGrominderLang(),
    target: String(options.target),
  })
  const jump = options.jump ?? resolveCommercialJumpUrl()
  if (jump) q.set('jump', jump)
  return `${COMMERCIAL_IOT_BASE}/#/enterTransit?${q.toString()}`
}

export function buildNewStationUrl(kind: StationKind, ctx?: StationJumpContext): string {
  if (kind === 'commercial') {
    return buildGrominderEnterTransitUrl({
      target: 1,
      plantId: '',
      loginName: ctx?.loginName,
      userId: ctx?.userId,
      lang: resolveGrominderLang(),
    })
  }

  if (useResidentialSsoJump()) {
    return buildResidentialSsoUrl({
      openAddPlant: true,
      userName: ctx?.loginName,
    })
  }

  const server = import.meta.env.VITE_SERVER_ORIGIN?.replace(/\/$/, '') || ''
  const token = encodeURIComponent(getToken() || '')
  return `${server}/plants/new?token=${token}&language=${resolveLang()}`
}

/** 户用：进入已有电站（测试环境走 SSO） */
export function buildResidentialStationViewUrl(plantId: string, ctx?: StationJumpContext): string {
  if (useResidentialSsoJump()) {
    return buildResidentialSsoUrl({ plantId, userName: ctx?.loginName })
  }
  return ''
}

/** 工商储：进入已有电站详情 */
export function buildCommercialStationViewUrl(plantId: string, ctx?: StationJumpContext): string {
  return buildGrominderEnterTransitUrl({
    target: 0,
    plantId,
    loginName: ctx?.loginName,
    userId: ctx?.userId,
    lang: resolveGrominderLang(),
  })
}

export async function fetchResidentialStations(params: Omit<FetchStationsParams, 'kind'>) {
  return fetchStationsByKind({ ...params, kind: 'residential' })
}

export async function fetchCommercialStations(params: Omit<FetchStationsParams, 'kind'>) {
  return fetchStationsByKind({ ...params, kind: 'commercial' })
}

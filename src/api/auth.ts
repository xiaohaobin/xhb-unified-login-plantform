import { http, type HttpRequestConfig, type HttpRequestOptions } from '@/api/http'
import { assertShineOk, type ShineApiResponse } from '@/api/shine'
import { ApiBusinessError } from '@/utils/apiError'
import { md5Hex } from '@/utils/md5'
import type { AppLocale } from '@/i18n'
import { mapLocaleToCookie, normalizeAppLocale } from '@/i18n/locale-options'
import { appRegionToCountryCode, readStoredAppRegion } from '@/utils/appRegion'

export interface LoginPayload {
  username: string
  password: string
}

export interface LoginResult {
  accessToken: string
  refreshToken?: string
  redirectHint?: 'server' | 'grominder' | 'unified'
  displayName?: string
}

export interface CheckCodeAccountItem {
  username: string
  temporaryToken: string
  avatar?: string | null
}

export type CheckCodeLoginOutcome =
  | { kind: 'tokens'; result: LoginResult }
  | { kind: 'chooseAccount'; accounts: CheckCodeAccountItem[] }

export type ForgotCheckCodeOutcome =
  | { kind: 'chooseAccount'; accounts: CheckCodeAccountItem[] }
  | { kind: 'resetPassword'; account: CheckCodeAccountItem }

interface ShineLoginData {
  token?: string
  refreshToken?: string
  userList?: CheckCodeAccountItem[]
}

export interface ShineUserInfo {
  id: number
  accountName: string
  email: string | null
  phone: string | null
  status: number
  createTime?: string
  updateTime?: string
}

/** GET /shine-user/userExpand/info 用户扩展信息 */
export interface ShineUserExpandInfo {
  id: number
  userId: number
  businessUserId?: number
  userName?: string
  nickName?: string
  avatar?: string | null
  gender?: number
  country?: string | null
  province?: string | null
  city?: string | null
  company?: string | null
  position?: string | null
  language?: string | null
  theme?: string | null
  status?: number
  createTime?: string
  updateTime?: string
}

const useMock = import.meta.env.VITE_USE_MOCK === 'true'

function toLoginResult(data: ShineLoginData, displayName?: string): LoginResult {
  if (!data.token) {
    throw new ApiBusinessError('登录失败', 400)
  }
  return {
    accessToken: data.token,
    refreshToken: data.refreshToken,
    redirectHint: 'unified',
    displayName,
  }
}

function normalizePhoneForApi(phone: string): string {
  let digits = phone.replace(/\D/g, '')
  if (digits.startsWith('86') && digits.length > 11) {
    digits = digits.slice(2)
  }
  return digits.slice(0, 11)
}

function postForm<T>(
  url: string,
  fields: Record<string, string>,
  options?: HttpRequestOptions,
) {
  const body = new URLSearchParams()
  for (const [k, v] of Object.entries(fields)) {
    body.set(k, v)
  }
  return http.post<ShineApiResponse<T>>(url, body, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    ...options,
  })
}

export async function loginApi(payload: LoginPayload) {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 300))
    return {
      accessToken: `mock.${btoa(payload.username)}.${Date.now()}`,
      refreshToken: 'mock-refresh',
      redirectHint: 'unified' as const,
      displayName: payload.username,
    }
  }

  const { data: body } = await http.post<ShineApiResponse<ShineLoginData>>('/shine-user/login', {
    username: payload.username,
    password: md5Hex(payload.password),
  })

  if (body.code !== 200 || !body.data?.token) {
    throw new ApiBusinessError(body.message || '登录失败', body.code)
  }

  return toLoginResult(body.data, payload.username)
}

/**
 * 发送手机登录验证码
 * POST /shine-user/login/sendLoginPhone
 * Content-Type: application/x-www-form-urlencoded
 * body: phone=13800138000
 */
export async function sendLoginPhoneCodeApi(phone: string) {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 200))
    return
  }
  const { data: body } = await postForm<true>('/shine-user/login/sendLoginPhone', {
    phone: normalizePhoneForApi(phone),
  })
  assertShineOk(body, '验证码发送失败')
}

/**
 * 发送邮箱登录验证码
 * POST /shine-user/login/sendLoginEmail
 * Content-Type: application/x-www-form-urlencoded
 * body: email=test@example.com
 */
export async function sendLoginEmailCodeApi(email: string) {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 200))
    return
  }
  const { data: body } = await postForm<true>('/shine-user/login/sendLoginEmail', { email })
  assertShineOk(body, '验证码发送失败')
}

/**
 * 注册 - 发送手机验证码
 * POST /shine-user/register/sendRegisterPhone
 * Content-Type: application/x-www-form-urlencoded
 * body: phone=13800138000
 */
export async function sendRegisterPhoneApi(phone: string) {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 200))
    return
  }
  const { data: body } = await postForm<true>(
    '/shine-user/register/sendRegisterPhone',
    { phone: normalizePhoneForApi(phone) },
    { skipAuth: true, skipAuthRefresh: true },
  )
  assertShineOk(body, '验证码发送失败')
}

/**
 * 注册 - 发送邮箱验证码
 * POST /shine-user/register/sendRegisterEmail
 * Content-Type: application/x-www-form-urlencoded
 * body: email=&username=
 */
export async function sendRegisterEmailApi(email: string, username: string) {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 200))
    return
  }
  const { data: body } = await postForm<true>(
    '/shine-user/register/sendRegisterEmail',
    { email: email.trim(), username: username.trim() },
    { skipAuth: true, skipAuthRefresh: true },
  )
  assertShineOk(body, '验证码发送失败')
}

/**
 * 手机/邮箱验证码登录
 * type: 7 手机，8 邮箱
 */
export async function loginByCheckCodeApi(payload: {
  contact: string
  code: string
  type: 7 | 8
}): Promise<CheckCodeLoginOutcome> {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 300))
    if (payload.code === '000000') {
      return {
        kind: 'chooseAccount',
        accounts: [
          { username: '用户1', temporaryToken: 'mock-t1', avatar: null },
          { username: '用户2', temporaryToken: 'mock-t2', avatar: null },
          { username: '用户3', temporaryToken: 'mock-t3', avatar: null },
          { username: '用户4', temporaryToken: 'mock-t4', avatar: null },
        ],
      }
    }
    return {
      kind: 'tokens',
      result: {
        accessToken: `mock.${btoa(payload.contact)}.${Date.now()}`,
        refreshToken: 'mock-refresh',
        redirectHint: 'unified',
        displayName: payload.contact,
      },
    }
  }

  const contact = payload.type === 7 ? normalizePhoneForApi(payload.contact) : payload.contact.trim()
  const code = payload.code.replace(/\D/g, '').slice(0, 6)

  const { data: body } = await postForm<ShineLoginData>('/shine-user/login/checkCode', {
    contact,
    code,
    type: String(payload.type),
  })

  const data = assertShineOk(body, '登录失败')

  if (data.userList && data.userList.length > 1) {
    return { kind: 'chooseAccount', accounts: data.userList }
  }

  if (data.userList?.length === 1) {
    const account = data.userList[0]!
    const result = await loginByTemporaryTokenApi({
      username: account.username,
      temporaryToken: account.temporaryToken,
    })
    return { kind: 'tokens', result }
  }

  return { kind: 'tokens', result: toLoginResult(data, payload.contact) }
}

/** 一手机号/邮箱绑定多账号时，选择账号后用临时令牌登录 */
export async function loginByTemporaryTokenApi(payload: {
  username: string
  temporaryToken: string
}) {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 300))
    return {
      accessToken: `mock.${btoa(payload.username)}.${Date.now()}`,
      refreshToken: 'mock-refresh',
      redirectHint: 'unified' as const,
      displayName: payload.username,
    }
  }

  const { data: body } = await postForm<ShineLoginData>('/shine-user/login/temporaryTokenLogin', {
    username: payload.username,
    temporaryToken: payload.temporaryToken,
  })

  const data = assertShineOk(body, '登录失败')
  return toLoginResult(data, payload.username)
}

/** 获取当前登录用户信息（GET，Authorization: Bearer accessToken） */
export async function getUserInfoApi() {
  if (useMock) {
    return {
      id: 0,
      accountName: 'Mock User',
      email: null,
      phone: null,
      status: 1,
    } satisfies ShineUserInfo
  }

  const { data: body } = await http.get<ShineApiResponse<ShineUserInfo>>('/shine-user/getInfo')
  return assertShineOk(body, '获取用户信息失败')
}

/**
 * 获取当前登录用户扩展信息
 * GET /shine-user/userExpand/info
 * Authorization: Bearer accessToken
 */
export async function getUserExpandInfoApi() {
  if (useMock) {
    return {
      id: 0,
      userId: 0,
      nickName: 'Mock User',
      avatar: null,
      language: 'zh',
      theme: 'light',
    } satisfies ShineUserExpandInfo
  }

  const { data: body } = await http.get<ShineApiResponse<ShineUserExpandInfo>>('/shine-user/userExpand/info')
  return assertShineOk(body, '获取用户扩展信息失败')
}

/** POST /shine-user/userExpand/updateUserInfo 请求体 */
export interface UpdateUserExpandInfoPayload {
  id: number
  accountName: string
  email: string
  phone: string
  status: number
  language: string
  country: string
}

function pickUpdateText(value: string | null | undefined): string {
  if (value == null) return ''
  return String(value).trim()
}

function pickUpdatePhone(value: string | null | undefined): string {
  const s = pickUpdateText(value)
  if (!s) return ''
  if (/^\+?\d{7,15}$/.test(s)) return s
  return ''
}

function pickUpdateEmail(value: string | null | undefined): string {
  const s = pickUpdateText(value)
  if (!s) return ''
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return s
  return ''
}

export function buildUpdateUserExpandInfoPayload(
  info: ShineUserInfo,
  expand: ShineUserExpandInfo,
  language: AppLocale,
): UpdateUserExpandInfoPayload {
  const country =
    pickUpdateText(expand.country) || appRegionToCountryCode(readStoredAppRegion())
  return {
    id: expand.id,
    accountName: pickUpdateText(info.accountName),
    email: pickUpdateEmail(info.email),
    phone: pickUpdatePhone(info.phone),
    status: info.status ?? 0,
    language: mapLocaleToCookie(language),
    country,
  }
}

/** 后端 language 已与目标 locale 一致时无需再 updateUserInfo */
export function expandLanguageMatchesLocale(
  expandLanguage: string | null | undefined,
  locale: AppLocale,
): boolean {
  const raw = expandLanguage?.trim()
  if (!raw) return false
  const cookie = mapLocaleToCookie(locale)
  if (raw === cookie || raw === locale) return true
  return normalizeAppLocale(raw) === locale
}

/**
 * 更新用户扩展信息（语言切换等）
 * POST /shine-user/userExpand/updateUserInfo
 */
export async function updateUserExpandInfoApi(payload: UpdateUserExpandInfoPayload) {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 150))
    return
  }
  const { data: body } = await http.post<ShineApiResponse<unknown>>(
    '/shine-user/userExpand/updateUserInfo',
    payload,
  )
  assertShineOk(body, '更新用户信息失败')
}

/**
 * 检查用户在指定子系统是否已有账号
 * GET /shine-user/userExpand/exists?accountName=&sysId=
 */
export async function checkUserExpandExistsApi(accountName: string, sysId: number): Promise<boolean> {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 100))
    return true
  }

  const { data: body } = await http.get<ShineApiResponse<boolean>>('/shine-user/userExpand/exists', {
    params: { accountName, sysId },
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
  return assertShineOk(body, '检查系统账号失败')
}

/** POST /shine-user/register/remote/registerUser */
export interface RemoteRegisterUserPayload {
  accountName: string
  sysId: number
}

/**
 * 为已登录用户在指定子系统开通账号（仅 accountName + sysId）
 * POST /shine-user/register/remote/registerUser
 */
export async function remoteRegisterUserApi(payload: RemoteRegisterUserPayload): Promise<void> {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 150))
    return
  }

  const { data: body } = await http.post<ShineApiResponse<unknown>>(
    '/shine-user/register/remote/registerUser',
    payload,
  )
  assertShineOk(body, '开通系统账号失败')
}

export interface RegisterCountryItem {
  countryCode: string
  countryName: string
  /** 在 agentNotNullCountry 中：展示安装商编号且必填 */
  agentRequired: boolean
  /** 在 workerCountry 中：展示安装工编号（选填） */
  workerAllowed: boolean
  raw: Record<string, unknown>
}

/** POST /shine-user/register/registerUser */
export interface RegisterUserPayload {
  username: string
  /** MD5 后的密码 */
  password: string
  phone: string
  email: string
  validateCode: string
  language: string
  country: string
  agentCode: string
  workerCode: string
  systemTypeList: number[]
}

function pickStr(raw: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const v = raw[key]
    if (v != null && String(v).trim() !== '') return String(v).trim()
  }
  return ''
}

function countryFieldsFromItem(item: unknown): { countryCode: string; countryName: string } | null {
  if (item == null) return null
  if (typeof item === 'string') {
    const label = item.trim()
    if (!label) return null
    return { countryCode: label, countryName: label }
  }
  if (typeof item !== 'object') return null
  const raw = item as Record<string, unknown>
  const countryCode = pickStr(raw, 'countryCode', 'code', 'country')
  const countryName = pickStr(raw, 'countryName', 'name', 'label', 'text')
  const label = countryCode || countryName
  if (!label) return null
  return {
    countryCode: countryCode || countryName,
    countryName: countryName || countryCode,
  }
}

function countryEntryKey(countryCode: string, countryName: string): string {
  return `${countryCode}\x1f${countryName}`
}

function upsertCountry(
  map: Map<string, RegisterCountryItem>,
  entry: { countryCode: string; countryName: string },
  flags: { agent?: boolean; worker?: boolean },
) {
  const key = countryEntryKey(entry.countryCode, entry.countryName)
  const existing = map.get(key)
  if (existing) {
    if (flags.agent) existing.agentRequired = true
    if (flags.worker) existing.workerAllowed = true
    return
  }
  map.set(key, {
    countryCode: entry.countryCode,
    countryName: entry.countryName,
    agentRequired: !!flags.agent,
    workerAllowed: !!flags.worker,
    raw: { countryCode: entry.countryCode, countryName: entry.countryName },
  })
}

function mergeCountryNames(
  target: Map<string, RegisterCountryItem>,
  arr: unknown[] | undefined,
  flags: { agent?: boolean; worker?: boolean },
) {
  if (!Array.isArray(arr)) return
  for (const item of arr) {
    const entry = countryFieldsFromItem(item)
    if (entry) upsertCountry(target, entry, flags)
  }
}

function normalizeCountryList(data: unknown): RegisterCountryItem[] {
  const map = new Map<string, RegisterCountryItem>()

  if (Array.isArray(data)) {
    mergeCountryNames(map, data, {})
  } else if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>
    mergeCountryNames(map, obj.serverList as unknown[] | undefined, {})
    mergeCountryNames(map, obj.agentNotNullCountry as unknown[] | undefined, { agent: true })
    mergeCountryNames(map, obj.workerCountry as unknown[] | undefined, { worker: true })
    mergeCountryNames(map, obj.countryCodeList as unknown[] | undefined, {})
    mergeCountryNames(map, obj.list as unknown[] | undefined, {})
    mergeCountryNames(map, obj.records as unknown[] | undefined, {})
  }

  const list = [...map.values()]
  list.sort((a, b) => {
    const aCn = a.countryCode === 'China'
    const bCn = b.countryCode === 'China'
    if (aCn && !bCn) return -1
    if (!aCn && bCn) return 1
    if (a.countryName === 'Other') return 1
    if (b.countryName === 'Other') return -1
    return a.countryName.localeCompare(b.countryName, 'zh-CN')
  })
  return list
}

function mockRegisterCountries(): RegisterCountryItem[] {
  return [
    {
      countryCode: 'China',
      countryName: 'China',
      agentRequired: false,
      workerAllowed: false,
      raw: {},
    },
    {
      countryCode: 'UnitedKingdom',
      countryName: 'UnitedKingdom',
      agentRequired: false,
      workerAllowed: true,
      raw: {},
    },
    {
      countryCode: 'Netherlands',
      countryName: 'Netherlands',
      agentRequired: true,
      workerAllowed: false,
      raw: {},
    },
    {
      countryCode: 'Germany',
      countryName: 'Germany',
      agentRequired: true,
      workerAllowed: false,
      raw: {},
    },
  ]
}

/**
 * 注册可选国家列表（公开接口，无需 Token）
 * POST /shine-user/register/countryCodeList
 */
export async function fetchRegisterCountryCodeListApi(): Promise<RegisterCountryItem[]> {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 150))
    return mockRegisterCountries()
  }

  try {
    const { data: body } = await postForm<unknown>(
      '/shine-user/register/countryCodeList',
      {},
      { skipAuth: true, skipAuthRefresh: true },
    )
    const list = normalizeCountryList(assertShineOk(body, '获取国家列表失败'))
    return list.length ? list : mockRegisterCountries()
  } catch {
    /* 接口异常时静默使用内置列表，不向用户暴露错误 */
    return mockRegisterCountries()
  }
}

/**
 * 用户注册
 * POST /shine-user/register/registerUser
 * Content-Type: application/json
 */
export async function registerUserApi(payload: RegisterUserPayload): Promise<void> {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 200))
    return
  }

  const { data: body } = await http.post<ShineApiResponse<unknown>>(
    '/shine-user/register/registerUser',
    payload,
    { skipAuth: true, skipAuthRefresh: true } as HttpRequestConfig,
  )
  assertShineOk(body, '注册失败')
}

/** 忘记密码：手机验证码 type=2，邮箱 type=4 */
export type ForgotCheckCodeType = 2 | 4

/**
 * 忘记密码 - 发送手机验证码
 * POST /shine-user/forgot/sendSms
 */
export async function sendForgotSmsApi(phone: string) {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 200))
    return
  }
  const { data: body } = await postForm<true>(
    '/shine-user/forgot/sendSms',
    { phoneNum: normalizePhoneForApi(phone) },
    { skipAuth: true },
  )
  assertShineOk(body, '验证码发送失败')
}

/**
 * 忘记密码 - 发送邮箱验证码
 * POST /shine-user/forgot/sendEmail
 */
export async function sendForgotEmailApi(email: string) {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 200))
    return
  }
  const { data: body } = await postForm<true>(
    '/shine-user/forgot/sendEmail',
    { email: email.trim() },
    { skipAuth: true },
  )
  assertShineOk(body, '验证码发送失败')
}

/**
 * 忘记密码 - 校验验证码（多账号时返回 userList）
 * POST /shine-user/forgot/checkCode
 */
export async function forgotCheckCodeApi(payload: {
  contact: string
  code: string
  type: ForgotCheckCodeType
}): Promise<ForgotCheckCodeOutcome> {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 300))
    if (payload.code === '000000') {
      return {
        kind: 'chooseAccount',
        accounts: [
          { username: '用户1', temporaryToken: 'mock-f1', avatar: null },
          { username: '用户2', temporaryToken: 'mock-f2', avatar: null },
        ],
      }
    }
    return {
      kind: 'resetPassword',
      account: { username: 'testuser', temporaryToken: 'mock-forgot-token', avatar: null },
    }
  }

  const contact =
    payload.type === 2 ? normalizePhoneForApi(payload.contact) : payload.contact.trim()
  const code = payload.code.replace(/\D/g, '').slice(0, 6)

  const { data: body } = await postForm<ShineLoginData>(
    '/shine-user/forgot/checkCode',
    {
      contact,
      code,
      type: String(payload.type),
    },
    { skipAuth: true },
  )

  const data = assertShineOk(body, '验证失败')

  if (data.userList && data.userList.length > 1) {
    return { kind: 'chooseAccount', accounts: data.userList }
  }

  if (data.userList?.length === 1) {
    return { kind: 'resetPassword', account: data.userList[0]! }
  }

  throw new ApiBusinessError('验证失败', 400)
}

/**
 * 忘记密码 - 重置密码
 * POST /shine-user/forgot/modifyPassword
 */
export async function forgotModifyPasswordApi(payload: {
  username: string
  temporaryToken: string
  password: string
  type: ForgotCheckCodeType
}) {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 300))
    return
  }
  const { data: body } = await postForm<unknown>(
    '/shine-user/forgot/modifyPassword',
    {
      username: payload.username,
      temporaryToken: payload.temporaryToken,
      password: md5Hex(payload.password),
      type: String(payload.type),
    },
    { skipAuth: true },
  )
  assertShineOk(body, '重置密码失败')
}

export async function logoutApi() {
  if (useMock) return

  const body = new URLSearchParams()
  await http.post<ShineApiResponse<unknown>>('/shine-user/logout', body, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    skipAuthRefresh: true,
  } as HttpRequestConfig)
}

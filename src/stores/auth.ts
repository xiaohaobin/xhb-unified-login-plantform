import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { type AppLocale } from '@/i18n'
import { mapLocaleToCookie } from '@/i18n/locale-options'
import {
  buildUpdateUserExpandInfoPayload,
  expandLanguageMatchesLocale,
  getUserExpandInfoApi,
  getUserInfoApi,
  loginApi,
  loginByCheckCodeApi,
  loginByTemporaryTokenApi,
  logoutApi,
  registerUserApi,
  type RegisterUserPayload,
  forgotCheckCodeApi,
  forgotModifyPasswordApi,
  sendForgotEmailApi,
  sendForgotSmsApi,
  type ForgotCheckCodeOutcome,
  sendLoginEmailCodeApi,
  sendLoginPhoneCodeApi,
  updateUserExpandInfoApi,
  type ForgotCheckCodeType,
  type CheckCodeLoginOutcome,
  type LoginResult,
  type ShineUserExpandInfo,
  type ShineUserInfo,
} from '@/api/auth'
import { clearTokens, getDisplayName, getRefreshToken, getToken, setTokens } from '@/utils/token'

function resolveDisplayName(info: ShineUserInfo, expand?: ShineUserExpandInfo | null): string {
  const base = info.accountName?.trim()
  if (base) return base
  const nick = expand?.nickName?.trim()
  if (nick) return nick
  const name = expand?.userName?.trim()
  if (name) return name
  return '—'
}

export const useAuthStore = defineStore('auth', () => {
  const displayName = ref<string | null>(getDisplayName())
  const userInfo = ref<ShineUserInfo | null>(null)
  const userExpand = ref<ShineUserExpandInfo | null>(null)
  /** 与 localStorage token 同步；勿仅用 computed(() => !!getToken())（无响应式依赖） */
  const hasAccessToken = ref(!!getToken())

  const isAuthenticated = computed(() => hasAccessToken.value)

  function applyUserProfile(info: ShineUserInfo, expand: ShineUserExpandInfo | null) {
    userInfo.value = info
    userExpand.value = expand
    const name = resolveDisplayName(info, expand)
    displayName.value = name
    setTokens(getToken()!, getRefreshToken(), name === '—' ? null : name)
  }

  async function finishLogin(res: LoginResult) {
    setTokens(res.accessToken, res.refreshToken ?? null, res.displayName ?? null)
    hasAccessToken.value = true
    displayName.value = res.displayName ?? displayName.value
    try {
      await fetchUserInfo()
    } catch {
      /* 登录已成功，拉取用户信息失败不阻塞跳转 */
    }
    return res
  }

  /** 拉取基础信息 + 扩展信息（进入需登录页、登录成功后） */
  async function fetchUserInfo() {
    const [info, expand] = await Promise.all([getUserInfoApi(), getUserExpandInfoApi()])
    applyUserProfile(info, expand)
    return { info, expand }
  }

  /** 仅拉取扩展信息（需要 avatar / theme 等时） */
  async function fetchUserExpandInfo() {
    const expand = await getUserExpandInfoApi()
    userExpand.value = expand
    if (userInfo.value) {
      displayName.value = resolveDisplayName(userInfo.value, expand)
    }
    return expand
  }

  /** 本地有 token 时校验并恢复用户信息；失败则清空登录态 */
  async function restoreSession() {
    if (!getToken()) return false
    try {
      await fetchUserInfo()
      return true
    } catch {
      clearTokens()
      hasAccessToken.value = false
      userInfo.value = null
      userExpand.value = null
      displayName.value = null
      return false
    }
  }

  async function login(username: string, password: string) {
    const res = await loginApi({ username, password })
    return finishLogin(res)
  }

  async function sendPhoneLoginCode(phone: string) {
    await sendLoginPhoneCodeApi(phone)
  }

  async function sendEmailLoginCode(email: string) {
    await sendLoginEmailCodeApi(email)
  }

  async function loginByCheckCode(contact: string, code: string, type: 7 | 8): Promise<CheckCodeLoginOutcome> {
    const outcome = await loginByCheckCodeApi({ contact, code, type })
    if (outcome.kind === 'tokens') {
      await finishLogin(outcome.result)
    }
    return outcome
  }

  async function loginByTemporaryToken(username: string, temporaryToken: string) {
    const res = await loginByTemporaryTokenApi({ username, temporaryToken })
    return finishLogin(res)
  }

  async function sendForgotPhoneCode(phone: string) {
    await sendForgotSmsApi(phone)
  }

  async function sendForgotEmailCode(email: string) {
    await sendForgotEmailApi(email)
  }

  async function forgotByCheckCode(
    contact: string,
    code: string,
    type: ForgotCheckCodeType,
  ): Promise<ForgotCheckCodeOutcome> {
    return forgotCheckCodeApi({ contact, code, type })
  }

  async function forgotModifyPassword(
    username: string,
    temporaryToken: string,
    password: string,
    type: ForgotCheckCodeType,
  ) {
    await forgotModifyPasswordApi({ username, temporaryToken, password, type })
  }

  async function register(payload: RegisterUserPayload, plainPassword: string) {
    await registerUserApi(payload)
    const res = await loginApi({ username: payload.username, password: plainPassword })
    return finishLogin(res)
  }

  /** 语言切换：同步到 userExpand/updateUserInfo */
  async function updateLanguage(locale: AppLocale) {
    if (!getToken()) return

    let info = userInfo.value
    let expand = userExpand.value
    if (!info || !expand) {
      try {
        const fetched = await fetchUserInfo()
        info = fetched.info
        expand = fetched.expand
      } catch {
        return
      }
    }

    if (expand && expandLanguageMatchesLocale(expand.language, locale)) {
      return
    }

    const payload = buildUpdateUserExpandInfoPayload(info, expand, locale)
    await updateUserExpandInfoApi(payload)
    userExpand.value = { ...expand, language: mapLocaleToCookie(locale) }
  }

  async function logout() {
    try {
      if (getToken()) await logoutApi()
    } catch {
      /* 接口失败仍清除本地登录态 */
    }
    clearTokens()
    hasAccessToken.value = false
    displayName.value = null
    userInfo.value = null
    userExpand.value = null
  }

  return {
    displayName,
    userInfo,
    userExpand,
    isAuthenticated,
    fetchUserInfo,
    fetchUserExpandInfo,
    restoreSession,
    login,
    sendPhoneLoginCode,
    sendEmailLoginCode,
    loginByCheckCode,
    loginByTemporaryToken,
    sendForgotPhoneCode,
    sendForgotEmailCode,
    forgotByCheckCode,
    forgotModifyPassword,
    register,
    updateLanguage,
    logout,
  }
})

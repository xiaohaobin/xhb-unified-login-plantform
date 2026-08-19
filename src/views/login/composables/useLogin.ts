import { ElMessage } from 'element-plus'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'
import { useLanguage } from '@/composables/useLanguage'
import { getErrorMessage } from '@/utils/apiError'
import type { CheckCodeAccountItem, ForgotCheckCodeType } from '@/api/auth'
import type { AppLocale } from '@/i18n'
import { validateRegisterPassword, sanitizePasswordInput, type RegisterPasswordIssue } from '@/utils/passwordValidate'
import { normalizeOtpCode, normalizePhoneContact } from '@/views/login/utils/contact'

const REMEMBER_KEY = 'ulp_login_remember'
const SAVED_USER_KEY = 'ulp_login_username'
const SAVED_PASS_KEY = 'ulp_login_password'
import { APP_REGION_STORAGE_KEY, appRegionToLocale, type AppRegion, readStoredAppRegion } from '@/utils/appRegion'

const COUNTRY_KEY = APP_REGION_STORAGE_KEY
const BG_DWELL_MS = 5000
const BG_FADE_MS = 1800

type LoginPanel =
  | 'login'
  | 'email'
  | 'phone'
  | 'forgot'
  | 'forgot-phone'
  | 'forgot-email'
  | 'forgot-reset'
type AccountPickerFrom = 'phone' | 'email' | 'forgot-phone' | 'forgot-email'
type AppCountry = AppRegion

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

function useOtpCountdown() {
  const busy = ref(false)
  const left = ref(0)
  let timer: number | null = null

  function clearTimer() {
    if (timer != null) {
      window.clearInterval(timer)
      timer = null
    }
  }

  function start(seconds = 60) {
    clearTimer()
    left.value = seconds
    timer = window.setInterval(() => {
      left.value = Math.max(0, left.value - 1)
      if (left.value <= 0) clearTimer()
    }, 1000)
  }

  onUnmounted(clearTimer)
  return { busy, left, start }
}

export function useLogin() {
  const { t, locale } = useI18n()
  const { setGuestLocale } = useLanguage()
  const auth = useAuthStore()
  const route = useRoute()
  const router = useRouter()

  const panel = ref<LoginPanel>('login')
  const username = ref('')
  const password = ref('')
  const rememberPwd = ref(false)
  const email = ref('')
  const emailCode = ref('')
  const phone = ref('')
  const phoneCode = ref('')
  const busy = ref(false)
  const formError = ref('')
  const agreeTerms = ref(false)

  const country = ref<AppCountry>(readStoredAppRegion())
  const phoneLoginEnabled = computed(() => country.value === 'cn')

  const localeModel = computed({
    get: () => locale.value as AppLocale,
    set: (v: AppLocale) => setGuestLocale(v),
  })

  const bgFadeDurationCss = `${BG_FADE_MS}ms`
  const topBgLayer = ref<0 | 1>(0)
  const bgFadeOut = ref(false)
  let bgCarouselAbort = false

  const emailOtp = useOtpCountdown()
  const phoneOtp = useOtpCountdown()

  const showTermsDialog = ref(false)
  const pendingAltPanel = ref<'email' | 'phone' | null>(null)

  const showAccountPicker = ref(false)
  const accountPickerFrom = ref<AccountPickerFrom>('email')
  const accountOptions = ref<CheckCodeAccountItem[]>([])
  const selectedAccount = ref<CheckCodeAccountItem | null>(null)
  const forgotResetAccount = ref<CheckCodeAccountItem | null>(null)
  const forgotModifyType = ref<ForgotCheckCodeType>(2)
  const forgotNewPassword = ref('')
  const forgotConfirmPassword = ref('')
  const forgotPasswordIssue = ref<RegisterPasswordIssue | null>(null)

  function loadCountry() {
    country.value = readStoredAppRegion()
  }

  function applyLocaleForRegion() {
    setGuestLocale(appRegionToLocale(country.value))
  }

  function persistCountry() {
    try {
      localStorage.setItem(COUNTRY_KEY, country.value)
    } catch {
      /* ignore */
    }
  }

  function loadRememberedCredentials() {
    try {
      if (localStorage.getItem(REMEMBER_KEY) === '1') {
        rememberPwd.value = true
        username.value = localStorage.getItem(SAVED_USER_KEY) || ''
        password.value = localStorage.getItem(SAVED_PASS_KEY) || ''
      }
    } catch {
      /* ignore */
    }
  }

  function persistRememberedCredentials() {
    try {
      if (rememberPwd.value) {
        localStorage.setItem(REMEMBER_KEY, '1')
        localStorage.setItem(SAVED_USER_KEY, username.value.trim())
        localStorage.setItem(SAVED_PASS_KEY, password.value)
      } else {
        localStorage.removeItem(REMEMBER_KEY)
        localStorage.removeItem(SAVED_USER_KEY)
        localStorage.removeItem(SAVED_PASS_KEY)
      }
    } catch {
      /* ignore */
    }
  }

  async function runBgCarousel() {
    while (!bgCarouselAbort) {
      await sleep(BG_DWELL_MS)
      if (bgCarouselAbort) break
      bgFadeOut.value = true
      await sleep(BG_FADE_MS)
      if (bgCarouselAbort) break
      bgFadeOut.value = false
      topBgLayer.value = topBgLayer.value === 0 ? 1 : 0
    }
  }

  async function afterLoginSuccess(res: { redirectHint?: string }) {
    const redir = typeof route.query.redirect === 'string' ? route.query.redirect : ''
    if (res.redirectHint === 'server' && import.meta.env.VITE_SERVER_ORIGIN) {
      window.location.href = import.meta.env.VITE_SERVER_ORIGIN
      return
    }
    if (res.redirectHint === 'grominder') {
      window.location.href = '/shine-industry-iot/'
      return
    }
    router.replace(redir && redir.startsWith('/') ? redir : '/stations')
  }

  function tryOpenAltLogin(target: 'email' | 'phone') {
    if (target === 'phone' && !phoneLoginEnabled.value) return
    formError.value = ''
    if (agreeTerms.value) {
      panel.value = target
      return
    }
    pendingAltPanel.value = target
    showTermsDialog.value = true
  }

  function declineTermsDialog() {
    showTermsDialog.value = false
    pendingAltPanel.value = null
  }

  function agreeTermsDialog() {
    agreeTerms.value = true
    showTermsDialog.value = false
    const target = pendingAltPanel.value
    pendingAltPanel.value = null
    if (target) panel.value = target
  }

  async function submitLogin() {
    formError.value = ''
    if (!agreeTerms.value) {
      formError.value = t('login.must_agree_terms')
      return
    }
    busy.value = true
    try {
      const res = await auth.login(username.value.trim(), password.value)
      persistRememberedCredentials()
      await afterLoginSuccess(res)
    } catch (e) {
      formError.value = getErrorMessage(e, t('login.load_failed'))
    } finally {
      busy.value = false
    }
  }

  function openAccountPicker(accounts: CheckCodeAccountItem[], from: AccountPickerFrom) {
    accountPickerFrom.value = from
    accountOptions.value = accounts
    selectedAccount.value = accounts[0] ?? null
    showAccountPicker.value = true
  }

  function closeAccountPicker() {
    showAccountPicker.value = false
    accountOptions.value = []
    selectedAccount.value = null
  }

  function selectAccount(account: CheckCodeAccountItem) {
    selectedAccount.value = account
  }

  function onForgotNewPasswordUpdate(v: string) {
    forgotNewPassword.value = sanitizePasswordInput(v)
    forgotPasswordIssue.value = null
    formError.value = ''
  }

  function onForgotConfirmPasswordUpdate(v: string) {
    forgotConfirmPassword.value = sanitizePasswordInput(v)
    formError.value = ''
  }

  function onForgotNewPasswordBlur() {
    forgotPasswordIssue.value = validateRegisterPassword(forgotNewPassword.value)
  }

  function onForgotConfirmPasswordBlur() {
    if (
      forgotConfirmPassword.value &&
      forgotNewPassword.value &&
      forgotNewPassword.value !== forgotConfirmPassword.value
    ) {
      formError.value = t('forgot.password_mismatch')
    }
  }

  const canSubmitForgotReset = computed(() => {
    if (busy.value) return false
    if (!forgotResetAccount.value) return false
    if (validateRegisterPassword(forgotNewPassword.value) !== 'ok') return false
    if (!forgotConfirmPassword.value) return false
    if (forgotNewPassword.value !== forgotConfirmPassword.value) return false
    return true
  })

  function openForgotResetPassword(account: CheckCodeAccountItem, type: ForgotCheckCodeType) {
    forgotResetAccount.value = account
    forgotModifyType.value = type
    forgotNewPassword.value = ''
    forgotConfirmPassword.value = ''
    forgotPasswordIssue.value = null
    formError.value = ''
    showAccountPicker.value = false
    panel.value = 'forgot-reset'
  }

  function backFromForgotReset() {
    formError.value = ''
    forgotResetAccount.value = null
    panel.value = forgotModifyType.value === 2 ? 'forgot-phone' : 'forgot-email'
  }

  async function confirmAccountPicker() {
    if (!selectedAccount.value) return
    const from = accountPickerFrom.value
    if (from === 'forgot-phone') {
      openForgotResetPassword(selectedAccount.value, 2)
      return
    }
    if (from === 'forgot-email') {
      openForgotResetPassword(selectedAccount.value, 4)
      return
    }

    busy.value = true
    formError.value = ''
    try {
      const res = await auth.loginByTemporaryToken(
        selectedAccount.value.username,
        selectedAccount.value.temporaryToken,
      )
      showAccountPicker.value = false
      await afterLoginSuccess(res)
    } catch (e) {
      formError.value = getErrorMessage(e, t('login.load_failed'))
    } finally {
      busy.value = false
    }
  }

  async function submitForgotResetPassword() {
    if (!forgotResetAccount.value || !canSubmitForgotReset.value) return
    formError.value = ''
    onForgotNewPasswordBlur()
    if (forgotPasswordIssue.value !== 'ok') return
    if (forgotNewPassword.value !== forgotConfirmPassword.value) {
      formError.value = t('forgot.password_mismatch')
      return
    }

    busy.value = true
    try {
      await auth.forgotModifyPassword(
        forgotResetAccount.value.username,
        forgotResetAccount.value.temporaryToken,
        forgotNewPassword.value,
        forgotModifyType.value,
      )
      forgotResetAccount.value = null
      forgotNewPassword.value = ''
      forgotConfirmPassword.value = ''
      panel.value = 'login'
      formError.value = ''
      ElMessage.success(t('forgot.reset_success'))
    } catch (e) {
      formError.value = getErrorMessage(e, t('forgot.reset_failed'))
    } finally {
      busy.value = false
    }
  }

  async function sendEmailCode() {
    if (emailOtp.busy.value || emailOtp.left.value > 0) return
    formError.value = ''
    if (!email.value.trim()) {
      formError.value = t('login.email_placeholder')
      return
    }
    emailOtp.busy.value = true
    try {
      await auth.sendEmailLoginCode(email.value.trim())
      emailOtp.start(60)
    } catch (e) {
      formError.value = getErrorMessage(e, t('login.load_failed'))
    } finally {
      emailOtp.busy.value = false
    }
  }

  async function submitEmailLogin() {
    formError.value = ''
    const code = normalizeOtpCode(emailCode.value)
    if (!code) {
      formError.value = t('login.code_placeholder')
      return
    }
    busy.value = true
    try {
      const outcome = await auth.loginByCheckCode(email.value.trim(), code, 8)
      if (outcome.kind === 'chooseAccount') {
        openAccountPicker(outcome.accounts, 'email')
        return
      }
      await afterLoginSuccess(outcome.result)
    } catch (e) {
      formError.value = getErrorMessage(e, t('login.load_failed'))
    } finally {
      busy.value = false
    }
  }

  function onPhoneUpdate(v: string) {
    phone.value = normalizePhoneContact(v)
  }

  function onPhoneCodeUpdate(v: string) {
    phoneCode.value = normalizeOtpCode(v)
  }

  function onEmailUpdate(v: string) {
    email.value = v
  }

  function onEmailCodeUpdate(v: string) {
    emailCode.value = normalizeOtpCode(v)
  }

  function backToLoginFromEmail() {
    email.value = ''
    emailCode.value = ''
    formError.value = ''
    emailOtp.left.value = 0
    panel.value = 'login'
  }

  function backToLoginFromPhone() {
    phone.value = ''
    phoneCode.value = ''
    formError.value = ''
    phoneOtp.left.value = 0
    panel.value = 'login'
  }

  async function sendPhoneCode() {
    if (phoneOtp.busy.value || phoneOtp.left.value > 0) return
    formError.value = ''
    const contact = normalizePhoneContact(phone.value)
    if (!contact) {
      formError.value = t('login.phone_placeholder')
      return
    }
    phone.value = contact
    phoneOtp.busy.value = true
    try {
      await auth.sendPhoneLoginCode(contact)
      phoneOtp.start(60)
    } catch (e) {
      formError.value = getErrorMessage(e, t('login.load_failed'))
    } finally {
      phoneOtp.busy.value = false
    }
  }

  async function submitPhoneLogin() {
    formError.value = ''
    const contact = normalizePhoneContact(phone.value)
    const code = normalizeOtpCode(phoneCode.value)
    if (!contact) {
      formError.value = t('login.phone_placeholder')
      return
    }
    if (!code) {
      formError.value = t('login.code_placeholder')
      return
    }
    busy.value = true
    try {
      const outcome = await auth.loginByCheckCode(contact, code, 7)
      if (outcome.kind === 'chooseAccount') {
        openAccountPicker(outcome.accounts, 'phone')
        return
      }
      await afterLoginSuccess(outcome.result)
    } catch (e) {
      formError.value = getErrorMessage(e, t('login.load_failed'))
    } finally {
      busy.value = false
    }
  }

  async function sendForgotPhoneCode() {
    if (phoneOtp.busy.value || phoneOtp.left.value > 0) return
    formError.value = ''
    const contact = normalizePhoneContact(phone.value)
    if (!contact) {
      formError.value = t('login.phone_placeholder')
      return
    }
    phone.value = contact
    phoneOtp.busy.value = true
    try {
      await auth.sendForgotPhoneCode(contact)
      phoneOtp.start(60)
    } catch (e) {
      formError.value = getErrorMessage(e, t('login.load_failed'))
    } finally {
      phoneOtp.busy.value = false
    }
  }

  async function submitForgotPhone() {
    formError.value = ''
    const contact = normalizePhoneContact(phone.value)
    const code = normalizeOtpCode(phoneCode.value)
    if (!contact) {
      formError.value = t('login.phone_placeholder')
      return
    }
    if (!code) {
      formError.value = t('login.code_placeholder')
      return
    }
    busy.value = true
    try {
      const outcome = await auth.forgotByCheckCode(contact, code, 2)
      if (outcome.kind === 'chooseAccount') {
        openAccountPicker(outcome.accounts, 'forgot-phone')
        return
      }
      openForgotResetPassword(outcome.account, 2)
    } catch (e) {
      formError.value = getErrorMessage(e, t('login.load_failed'))
    } finally {
      busy.value = false
    }
  }

  async function sendForgotEmailCode() {
    if (emailOtp.busy.value || emailOtp.left.value > 0) return
    formError.value = ''
    if (!email.value.trim()) {
      formError.value = t('login.email_placeholder')
      return
    }
    emailOtp.busy.value = true
    try {
      await auth.sendForgotEmailCode(email.value.trim())
      emailOtp.start(60)
    } catch (e) {
      formError.value = getErrorMessage(e, t('login.load_failed'))
    } finally {
      emailOtp.busy.value = false
    }
  }

  async function submitForgotEmail() {
    formError.value = ''
    const code = normalizeOtpCode(emailCode.value)
    if (!email.value.trim()) {
      formError.value = t('login.email_placeholder')
      return
    }
    if (!code) {
      formError.value = t('login.code_placeholder')
      return
    }
    busy.value = true
    try {
      const outcome = await auth.forgotByCheckCode(email.value.trim(), code, 4)
      if (outcome.kind === 'chooseAccount') {
        openAccountPicker(outcome.accounts, 'forgot-email')
        return
      }
      openForgotResetPassword(outcome.account, 4)
    } catch (e) {
      formError.value = getErrorMessage(e, t('login.load_failed'))
    } finally {
      busy.value = false
    }
  }

  onMounted(() => {
    loadCountry()
    applyLocaleForRegion()
    loadRememberedCredentials()
    if (route.query.panel === 'forgot') {
      panel.value = 'forgot'
    }
    bgCarouselAbort = false
    void runBgCarousel()
  })

  onUnmounted(() => {
    bgCarouselAbort = true
  })

  watch(country, () => {
    persistCountry()
    applyLocaleForRegion()
    if (phoneLoginEnabled.value) return
    if (panel.value === 'phone') panel.value = 'email'
    if (panel.value === 'forgot-phone') panel.value = 'forgot-email'
    if (pendingAltPanel.value === 'phone') pendingAltPanel.value = null
  })

  watch(panel, () => {
    formError.value = ''
    if (panel.value !== 'forgot-reset') {
      showAccountPicker.value = false
      accountOptions.value = []
      selectedAccount.value = null
    }
  })

  const accountPickerHint = computed(() => {
    const from = accountPickerFrom.value
    if (from === 'forgot-phone') return t('forgot.choose_account_hint_phone')
    if (from === 'forgot-email') return t('forgot.choose_account_hint_email')
    if (from === 'phone') return t('login.choose_account_hint_phone')
    return t('login.choose_account_hint_email')
  })

  const forgotRegionLabel = computed(() =>
    country.value === 'cn' ? t('login.country_china') : t('login.country_global'),
  )

  function openForgotPassword() {
    formError.value = ''
    panel.value = 'forgot'
  }

  function onForgotChooseChannel(channel: 'phone' | 'email') {
    if (channel === 'phone' && !phoneLoginEnabled.value) {
      panel.value = 'forgot-email'
      return
    }
    formError.value = ''
    phoneCode.value = ''
    emailCode.value = ''
    panel.value = channel === 'phone' ? 'forgot-phone' : 'forgot-email'
  }

  function backFromForgotPhone() {
    phone.value = ''
    phoneCode.value = ''
    formError.value = ''
    phoneOtp.left.value = 0
    panel.value = 'forgot'
  }

  function backFromForgotEmail() {
    email.value = ''
    emailCode.value = ''
    formError.value = ''
    emailOtp.left.value = 0
    panel.value = 'forgot'
  }

  function backFromForgotPanel() {
    phone.value = ''
    phoneCode.value = ''
    email.value = ''
    emailCode.value = ''
    formError.value = ''
    phoneOtp.left.value = 0
    emailOtp.left.value = 0
    panel.value = 'login'
  }

  return {
    panel,
    username,
    password,
    rememberPwd,
    email,
    emailCode,
    phone,
    phoneCode,
    busy,
    formError,
    agreeTerms,
    showTermsDialog,
    tryOpenAltLogin,
    declineTermsDialog,
    agreeTermsDialog,
    country,
    phoneLoginEnabled,
    localeModel,
    bgFadeDurationCss,
    topBgLayer,
    bgFadeOut,
    emailCodeBusy: emailOtp.busy,
    emailCodeLeft: emailOtp.left,
    phoneCodeBusy: phoneOtp.busy,
    phoneCodeLeft: phoneOtp.left,
    submitLogin,
    sendEmailCode,
    submitEmailLogin,
    onPhoneUpdate,
    onPhoneCodeUpdate,
    onEmailUpdate,
    onEmailCodeUpdate,
    backToLoginFromEmail,
    backToLoginFromPhone,
    sendPhoneCode,
    submitPhoneLogin,
    showAccountPicker,
    accountPickerFrom,
    accountPickerHint,
    accountOptions,
    selectedAccount,
    closeAccountPicker,
    selectAccount,
    confirmAccountPicker,
    forgotRegionLabel,
    forgotNewPassword,
    forgotConfirmPassword,
    forgotPasswordIssue,
    canSubmitForgotReset,
    backFromForgotReset,
    submitForgotResetPassword,
    onForgotNewPasswordUpdate,
    onForgotConfirmPasswordUpdate,
    onForgotNewPasswordBlur,
    onForgotConfirmPasswordBlur,
    openForgotPassword,
    onForgotChooseChannel,
    backFromForgotPhone,
    backFromForgotEmail,
    backFromForgotPanel,
    sendForgotPhoneCode,
    submitForgotPhone,
    sendForgotEmailCode,
    submitForgotEmail,
  }
}

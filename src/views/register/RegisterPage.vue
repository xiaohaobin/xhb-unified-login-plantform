<template>
  <div class="register-page">
    <header class="register-header">
      <img class="logo-img" :src="logoGrowatt" alt="Growatt" />
      <RouterLink class="to-login" :to="{ name: 'login' }">
        <img class="to-login-ic" :src="exitIcon" alt="" width="18" height="18" />
        <span>{{ t('login.login') }}</span>
      </RouterLink>
    </header>

    <main class="register-main">
      <section class="register-card">
        <h1 class="register-title">{{ t('register.account') }}</h1>

        <el-form class="register-form" label-position="top" @submit.prevent="submitRegister()">
          <el-form-item>
            <template #label> <span class="req">*</span>{{ t('register.system') }} </template>
            <el-checkbox-group v-model="systemTypes" class="system-row">
              <el-checkbox value="commercial" class="system-card-check" border>
                <span class="system-check" aria-hidden="true">
                  <span class="system-check-mark">✓</span>
                </span>
                <span class="system-icon-wrap">
                  <img class="system-img" :src="iconCommercial" alt="" />
                </span>
                <span class="system-name">{{ t('register.commercial_title') }}</span>
                <span class="system-desc">{{ t('register.commercial_desc') }}</span>
              </el-checkbox>
              <el-checkbox value="residential" class="system-card-check" border>
                <span class="system-check" aria-hidden="true">
                  <span class="system-check-mark">✓</span>
                </span>
                <span class="system-icon-wrap">
                  <img class="system-img" :src="iconResidential" alt="" />
                </span>
                <span class="system-name">{{ t('register.residential') }}</span>
                <span class="system-desc">{{ t('register.residential_desc') }}</span>
              </el-checkbox>
            </el-checkbox-group>
          </el-form-item>

          <el-form-item>
            <template #label> <span class="req">*</span>{{ t('register.country') }} </template>
            <el-select
              v-model="countryCode"
              class="country-select"
              popper-class="country-select-popper"
              size="large"
              filterable
              fit-input-width
              :loading="countryLoading"
              :placeholder="t('register.country_placeholder')"
              :filter-placeholder="t('register.country_search_placeholder')"
              :no-match-text="t('register.country_no_match')"
              :disabled="countryLoading && !countries.length"
            >
              <el-option
                v-for="item in countries"
                :key="item.countryCode"
                :value="item.countryCode"
                :label="item.countryName"
              />
            </el-select>
            <p class="field-hint">{{ t('register.country_hint') }}</p>
          </el-form-item>

          <el-form-item>
            <template #label> <span class="req">*</span>{{ t('login.username') }} </template>
            <el-input
              v-model="username"
              size="large"
              maxlength="20"
              :placeholder="t('login.input_placeholder')"
              autocomplete="username"
              @update:model-value="onUsernameInput"
              @blur="onUsernameBlur"
            />
            <p v-if="usernameIssue && usernameIssue !== 'ok'" class="field-error">
              {{ t(`login.${usernameIssue}`) }}
            </p>
          </el-form-item>

          <el-form-item>
            <template #label> <span class="req">*</span>{{ t('login.password') }} </template>
            <el-input
              v-model="password"
              size="large"
              type="password"
              show-password
              maxlength="20"
              :placeholder="t('login.input_placeholder')"
              autocomplete="new-password"
              @input="onPasswordInput"
              @blur="onPasswordBlur"
            />
            <p v-if="passwordIssue && passwordIssue !== 'ok'" class="field-error">
              {{ t(passwordIssueMessageKey(passwordIssue)) }}
            </p>
          </el-form-item>

          <el-form-item v-if="showPhoneField">
            <template #label> <span class="req">*</span>{{ t('login.phone') }} </template>
            <el-input
              v-model="phone"
              size="large"
              type="tel"
              maxlength="11"
              :placeholder="t('login.phone_placeholder')"
              autocomplete="tel"
              inputmode="tel"
              @update:model-value="onPhoneInput"
              @blur="onPhoneBlur"
            />
            <p v-if="phoneTouched && !isPhoneValid" class="field-error">{{ t('register.phone_invalid') }}</p>
          </el-form-item>

          <el-form-item v-else>
            <template #label> <span class="req">*</span>{{ t('login.email') }} </template>
            <el-input
              v-model="email"
              size="large"
              type="email"
              :placeholder="t('login.input_placeholder')"
              autocomplete="email"
              @blur="onEmailBlur"
            />
            <p v-if="emailTouched && !isEmailValid" class="field-error">{{ t('register.email_invalid') }}</p>
          </el-form-item>

          <el-form-item>
            <template #label> <span class="req">*</span>{{ t('login.verification_code') }} </template>
            <div class="code-row">
              <el-form-item class="code-field">
                <el-input v-model="verifyCode" size="large" :placeholder="t('login.code_placeholder')" inputmode="numeric" autocomplete="one-time-code" />
              </el-form-item>
              <el-button
                class="code-btn"
                type="primary"
                :disabled="!canSendVerifyCode"
                @click="sendVerifyCode()"
              >
                {{ codeLeft > 0 ? `${codeLeft}s` : t('login.get_code') }}
              </el-button>
            </div>
          </el-form-item>

          <el-form-item v-if="showAgentField">
            <template #label>
              <span v-if="agentFieldRequired" class="req">*</span>{{ t('register.installer_code') }}
            </template>
            <el-input
              v-model="installerCode"
              size="large"
              maxlength="6"
              :placeholder="t('register.installer_code_placeholder')"
              @update:model-value="onInstallerCodeInput"
              @blur="onInstallerCodeBlur"
            />
            <p v-if="installerCodeIssue" class="field-error">{{ installerCodeIssueText }}</p>
          </el-form-item>

          <el-form-item v-if="showWorkerField">
            <template #label>{{ t('register.installer_worker_code') }}</template>
            <el-input
              v-model="installerWorkerCode"
              size="large"
              maxlength="6"
              :placeholder="t('register.installer_worker_code_placeholder')"
              @update:model-value="onInstallerWorkerCodeInput"
              @blur="onInstallerWorkerCodeBlur"
            />
            <p v-if="installerWorkerCodeIssue" class="field-error">{{ installerWorkerCodeIssueText }}</p>
          </el-form-item>

          <el-form-item class="terms-item">
            <el-checkbox v-model="agreeTerms">
              <span class="terms-text">
                {{ t('login.terms_prefix') }}
                <el-link
                  :href="USER_AGREEMENT_URL"
                  target="_blank"
                  rel="noopener noreferrer"
                  type="primary"
                  underline="never"
                  >{{ t('login.user_agreement') }}</el-link
                >&
                <el-link
                  :href="PRIVACY_POLICY_URL"
                  target="_blank"
                  rel="noopener noreferrer"
                  type="primary"
                  underline="never"
                  >{{ t('login.privacy_policy') }}</el-link
                >
              </span>
            </el-checkbox>
          </el-form-item>

          <p v-if="formError" class="form-error">{{ formError }}</p>

          <el-button
            class="register-submit"
            type="primary"
            native-type="submit"
            size="large"
            :loading="busy"
            :disabled="!canSubmitRegister"
          >
            {{ t('login.register') }}
          </el-button>
        </el-form>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import {
  fetchRegisterCountryCodeListApi,
  sendRegisterEmailApi,
  sendRegisterPhoneApi,
  type RegisterCountryItem,
} from '@/api/auth';
import { md5Hex } from '@/utils/md5';
import { buildRegisterSystemTypeList } from '@/utils/register';
import { useAuthStore } from '@/stores/auth';
import { useLanguage } from '@/composables/useLanguage';
import { applyUrlLanguageParam, resolveGuestLocale } from '@/utils/envLocale';
import {
  sanitizeInstallerCodeInput,
  validateInstallerCode,
  type InstallerCodeIssue,
} from '@/utils/installerCode';
import {
  sanitizeUsernameInput,
  validateUsername,
  validateUsernameOnBlur,
  type UsernameIssue,
} from '@/utils/usernameValidate';
import { isValidEmail } from '@/utils/emailValidate';
import { getErrorMessage } from '@/utils/apiError';
import { PRIVACY_POLICY_URL, USER_AGREEMENT_URL } from '@/utils/legalLinks';
import {
  isValidChinaPhone,
  sanitizeChinaPhoneInput,
} from '@/utils/phoneValidate';
import {
  validateRegisterPassword,
  passwordIssueMessageKey,
  sanitizePasswordInput,
  type RegisterPasswordIssue,
} from '@/utils/passwordValidate';

import logoGrowatt from '@/assets/login/growatt.png';
import iconCommercial from '@/assets/login/registerTab1.png';
import iconResidential from '@/assets/login/registerTab2.png';
import exitIcon from '@/assets/login/exit.png';

type SystemType = 'commercial' | 'residential';

const { t } = useI18n();
const { initGuestFromEnv } = useLanguage();
const auth = useAuthStore();
const router = useRouter();

const urlLang = applyUrlLanguageParam();

const systemTypes = ref<SystemType[]>(['commercial', 'residential']);
const countries = ref<RegisterCountryItem[]>([]);
const countryCode = ref('');
const countryLoading = ref(false);
const username = ref('');
const password = ref('');
const phone = ref('');
const email = ref('');
const installerCode = ref('');
const installerWorkerCode = ref('');
const verifyCode = ref('');
const agreeTerms = ref(false);
const busy = ref(false);
const formError = ref('');
const usernameIssue = ref<UsernameIssue | null>(null);
const passwordIssue = ref<RegisterPasswordIssue | null>(null);
const phoneTouched = ref(false);
const emailTouched = ref(false);
const codeBusy = ref(false);
const codeLeft = ref(0);
let codeTimer: number | null = null;

const isPhoneValid = computed(() => isValidChinaPhone(phone.value));
const isEmailValid = computed(() => isValidEmail(email.value));

const canSendVerifyCode = computed(() => {
  if (codeBusy.value || codeLeft.value > 0) return false;
  if (!countryCode.value) return false;
  if (showPhoneField.value) return isPhoneValid.value;
  return isEmailValid.value && validateUsername(username.value) === 'ok';
});

const canSubmitRegister = computed(() => {
  if (busy.value) return false;
  if (!systemTypes.value.length) return false;
  if (!countryCode.value) return false;
  if (validateUsername(username.value) !== 'ok') return false;
  if (validateRegisterPassword(password.value) !== 'ok') return false;
  if (!verifyCode.value.trim()) return false;
  if (!agreeTerms.value) return false;
  if (showPhoneField.value) {
    if (!isPhoneValid.value) return false;
  } else if (!isEmailValid.value) {
    return false;
  }
  if (showAgentField.value && validateInstallerCode(installerCode.value, true) !== 'ok') {
    return false;
  }
  if (
    showWorkerField.value &&
    installerWorkerCode.value.trim() &&
    validateInstallerCode(installerWorkerCode.value, false) !== 'ok'
  ) {
    return false;
  }
  return true;
});

const selectedCountry = computed(() => countries.value.find(c => c.countryCode === countryCode.value));

const showPhoneField = computed(() => countryCode.value === 'China')

const showAgentField = computed(() => selectedCountry.value?.agentRequired === true)
const agentFieldRequired = computed(() => showAgentField.value)
const showWorkerField = computed(() => selectedCountry.value?.workerAllowed === true)

const installerCodeIssue = ref<InstallerCodeIssue | null>(null)
const installerWorkerCodeIssue = ref<InstallerCodeIssue | null>(null)

const installerCodeIssueText = computed(() => {
  if (installerCodeIssue.value === 'required') return t('register.installer_code_required')
  if (installerCodeIssue.value === 'format') return t('register.installer_code_invalid')
  return ''
})

const installerWorkerCodeIssueText = computed(() => {
  if (installerWorkerCodeIssue.value === 'format') return t('register.installer_worker_code_invalid')
  return ''
})

watch(countryCode, () => {
  phone.value = '';
  email.value = '';
  phoneTouched.value = false;
  emailTouched.value = false;
  installerCode.value = ''
  installerWorkerCode.value = ''
  installerCodeIssue.value = null
  installerWorkerCodeIssue.value = null
  verifyCode.value = ''
  clearCodeTimer();
  codeLeft.value = 0;
});

onMounted(() => {
  initGuestFromEnv(urlLang, resolveGuestLocale());
  void loadCountries();
});

onUnmounted(() => {
  clearCodeTimer();
});

async function loadCountries() {
  countryLoading.value = true;
  try {
    const list = await fetchRegisterCountryCodeListApi();
    countries.value = list;
    if (!countryCode.value && list.length) {
      const cn = list.find((c) => c.countryCode === 'China');
      countryCode.value = cn?.countryCode ?? list[0]!.countryCode;
    }
  } finally {
    countryLoading.value = false;
  }
}

function clearCodeTimer() {
  if (codeTimer != null) {
    window.clearInterval(codeTimer);
    codeTimer = null;
  }
}

function startCodeCountdown(seconds = 60) {
  clearCodeTimer();
  codeLeft.value = seconds;
  codeTimer = window.setInterval(() => {
    codeLeft.value = Math.max(0, codeLeft.value - 1);
    if (codeLeft.value <= 0) clearCodeTimer();
  }, 1000);
}

function onUsernameInput(value: string) {
  username.value = sanitizeUsernameInput(value)
  usernameIssue.value = null
}

function onUsernameBlur() {
  usernameIssue.value = validateUsernameOnBlur(username.value)
}

function ensureUsernameValid(): boolean {
  usernameIssue.value = validateUsername(username.value)
  return usernameIssue.value === 'ok'
}

function onPasswordInput() {
  password.value = sanitizePasswordInput(password.value)
  passwordIssue.value = null
}

function onPasswordBlur() {
  passwordIssue.value = validateRegisterPassword(password.value)
}

function onPhoneInput(value: string) {
  phone.value = sanitizeChinaPhoneInput(value)
}

function onPhoneBlur() {
  phoneTouched.value = true
}

function onEmailBlur() {
  emailTouched.value = true
}

function onInstallerCodeInput(value: string) {
  installerCode.value = sanitizeInstallerCodeInput(value)
  installerCodeIssue.value = null
}

function onInstallerCodeBlur() {
  if (!showAgentField.value) return
  const issue = validateInstallerCode(installerCode.value, true)
  installerCodeIssue.value = issue === 'ok' ? null : issue
}

function onInstallerWorkerCodeInput(value: string) {
  installerWorkerCode.value = sanitizeInstallerCodeInput(value)
  installerWorkerCodeIssue.value = null
}

/** 选填：空或恰好 5~6 位；有内容但不足 5 位等在失焦时提示 */
function onInstallerWorkerCodeBlur() {
  if (!showWorkerField.value) return
  const issue = validateInstallerCode(installerWorkerCode.value, false)
  installerWorkerCodeIssue.value = issue === 'format' ? 'format' : null
}

function validateInstallerFields(): boolean {
  installerCodeIssue.value = null
  installerWorkerCodeIssue.value = null
  if (showAgentField.value) {
    const agent = validateInstallerCode(installerCode.value, true)
    if (agent !== 'ok') {
      installerCodeIssue.value = agent
      return false
    }
  }
  if (showWorkerField.value && installerWorkerCode.value.trim()) {
    const worker = validateInstallerCode(installerWorkerCode.value, false)
    if (worker === 'format') {
      installerWorkerCodeIssue.value = 'format'
      return false
    }
  }
  return true
}

async function sendVerifyCode() {
  if (!canSendVerifyCode.value) return
  formError.value = '';
  codeBusy.value = true;
  try {
    if (showPhoneField.value) {
      await sendRegisterPhoneApi(phone.value.trim());
    } else {
      if (!ensureUsernameValid()) return;
      await sendRegisterEmailApi(email.value.trim(), username.value.trim());
    }
    startCodeCountdown(60);
  } catch (e) {
    formError.value = getErrorMessage(e, t('login.load_failed'));
  } finally {
    codeBusy.value = false;
  }
}

async function submitRegister() {
  if (!canSubmitRegister.value) return
  formError.value = '';
  if (!ensureUsernameValid()) return
  onPasswordBlur()
  if (passwordIssue.value !== 'ok') return
  if (!validateInstallerFields()) return
  busy.value = true;
  try {
    const usePhone = showPhoneField.value;
    await auth.register(
      {
        username: username.value.trim(),
        password: md5Hex(password.value),
        phone: usePhone ? phone.value.trim() : '',
        email: usePhone ? '' : email.value.trim(),
        validateCode: verifyCode.value.trim(),
        language: '',
        country: countryCode.value,
        agentCode: installerCode.value.trim(),
        workerCode: installerWorkerCode.value.trim(),
        systemTypeList: buildRegisterSystemTypeList(systemTypes.value),
      },
      password.value,
    )
    await router.replace({ name: 'stations' })
  } catch (e) {
    formError.value = getErrorMessage(e, t('login.load_failed'));
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
@import './register.css';

.register-form :deep(.el-button.code-btn:not(.is-disabled)),
.register-form :deep(.el-button.register-submit:not(.is-disabled)) {
  cursor: pointer !important;
}
</style>

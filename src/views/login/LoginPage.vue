<template>
  <div class="page">
    <div class="bg-stack" aria-hidden="true" :style="{ '--login-bg-fade': bgFadeDurationCss }">
      <div class="bg-layer" :class="{ 'is-top': topBgLayer === 0, 'fade-out': topBgLayer === 0 && bgFadeOut }" :style="{ backgroundImage: `url(${bg1})` }" />
      <div class="bg-layer" :class="{ 'is-top': topBgLayer === 1, 'fade-out': topBgLayer === 1 && bgFadeOut }" :style="{ backgroundImage: `url(${bg2})` }" />
    </div>

    <header class="top-bar">
      <img class="logo-img" :src="logoGrowatt" alt="Growatt" />
      <div class="top-actions">
        <div ref="topSelectPopperHost" class="top-select-popper-host" aria-hidden="true" />
        <el-select v-model="country" class="top-select" :append-to="topSelectPopperHost!" :teleported="true">
          <el-option value="cn" :label="t('login.country_china')" />
          <el-option value="global" :label="t('login.country_global')" />
          <el-option value="australia" :label="t('login.country_australia')" />
        </el-select>
        <el-select v-model="localeModel" class="top-select top-select--lang" :append-to="topSelectPopperHost!" :teleported="true">
          <el-option
            v-for="opt in LOCALE_OPTIONS"
            :key="opt.value"
            :value="opt.value"
            :label="opt.label"
          />
        </el-select>
      </div>
    </header>

    <main class="card-wrap">
      <section class="card">
        <AccountPickerPanel
          v-if="showAccountPicker"
          :hint="accountPickerHint"
          :accounts="accountOptions"
          :selected="selectedAccount"
          :busy="busy"
          :form-error="formError"
          @back="closeAccountPicker()"
          @select="selectAccount"
          @confirm="confirmAccountPicker()"
        />

        <ForgotPasswordPanel
          v-else-if="panel === 'forgot'"
          :region-label="forgotRegionLabel"
          :show-phone-option="phoneLoginEnabled"
          @back="backFromForgotPanel()"
          @choose-channel="onForgotChooseChannel"
        />

        <ContactOtpPanel
          v-else-if="panel === 'email'"
          channel="email"
          :title="t('login.email_login')"
          :contact="email"
          :code="emailCode"
          :busy="busy"
          :form-error="formError"
          :code-busy="emailCodeBusy"
          :code-left="emailCodeLeft"
          @back="backToLoginFromEmail()"
          @update:contact="onEmailUpdate"
          @update:code="onEmailCodeUpdate"
          @send-code="sendEmailCode()"
          @submit="submitEmailLogin()"
        />

        <ContactOtpPanel
          v-else-if="panel === 'phone' && phoneLoginEnabled"
          channel="phone"
          :title="t('login.phone_login')"
          :contact="phone"
          :code="phoneCode"
          :busy="busy"
          :form-error="formError"
          :code-busy="phoneCodeBusy"
          :code-left="phoneCodeLeft"
          @back="backToLoginFromPhone()"
          @update:contact="onPhoneUpdate"
          @update:code="onPhoneCodeUpdate"
          @send-code="sendPhoneCode()"
          @submit="submitPhoneLogin()"
        />

        <ContactOtpPanel
          v-else-if="panel === 'forgot-phone'"
          channel="phone"
          :title="t('forgot.phone_title')"
          :contact="phone"
          :code="phoneCode"
          :busy="busy"
          :form-error="formError"
          :code-busy="phoneCodeBusy"
          :code-left="phoneCodeLeft"
          :submit-label="t('login.confirm')"
          @back="backFromForgotPhone()"
          @update:contact="onPhoneUpdate"
          @update:code="onPhoneCodeUpdate"
          @send-code="sendForgotPhoneCode()"
          @submit="submitForgotPhone()"
        />

        <ForgotResetPasswordPanel
          v-else-if="panel === 'forgot-reset'"
          :new-password="forgotNewPassword"
          :confirm-password="forgotConfirmPassword"
          :busy="busy"
          :can-submit="canSubmitForgotReset"
          :form-error="formError"
          :password-issue="forgotPasswordIssue"
          @back="backFromForgotReset()"
          @update:new-password="onForgotNewPasswordUpdate"
          @update:confirm-password="onForgotConfirmPasswordUpdate"
          @blur-new-password="onForgotNewPasswordBlur()"
          @blur-confirm-password="onForgotConfirmPasswordBlur()"
          @submit="submitForgotResetPassword()"
        />

        <ContactOtpPanel
          v-else-if="panel === 'forgot-email'"
          channel="email"
          :title="t('forgot.email_title')"
          :contact="email"
          :code="emailCode"
          :busy="busy"
          :form-error="formError"
          :code-busy="emailCodeBusy"
          :code-left="emailCodeLeft"
          :submit-label="t('login.confirm')"
          @back="backFromForgotEmail()"
          @update:contact="onEmailUpdate"
          @update:code="onEmailCodeUpdate"
          @send-code="sendForgotEmailCode()"
          @submit="submitForgotEmail()"
        />

        <template v-else>
          <h1 class="card-title">{{ t('login.brand_panel_title') }}</h1>
          <el-form class="login-form" label-position="top" @submit.prevent="submitLogin()">
            <el-form-item>
              <el-input v-model="username" size="large" :placeholder="t('login.username_placeholder')" autocomplete="username">
                <template #prefix>
                  <img class="field-icon" :src="iconUser" alt="" width="20" height="20" />
                </template>
              </el-input>
            </el-form-item>
            <el-form-item>
              <el-input
                v-model="password"
                size="large"
                type="password"
                show-password
                :placeholder="t('login.password_placeholder')"
                autocomplete="current-password"
              >
                <template #prefix>
                  <img class="field-icon" :src="iconPassword" alt="" width="20" height="20" />
                </template>
              </el-input>
            </el-form-item>
            <div class="row-between">
              <el-checkbox v-model="rememberPwd">{{ t('login.remember_password') }}</el-checkbox>
              <el-button link type="info" class="forgot-btn" @click="openForgotPassword()">
                {{ t('login.forgot_password') }}
              </el-button>
            </div>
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
            <el-button class="login-submit" type="primary" native-type="submit" size="large" :loading="busy">
              {{ t('login.login') }}
            </el-button>
          </el-form>
          <p class="register-line">
            {{ t('login.no_account_prefix') }}
            <RouterLink class="register-link" :to="{ name: 'register' }">{{ t('register.account') }}</RouterLink>
          </p>
          <el-divider>{{ t('login.other_login') }}</el-divider>
          <div class="alt-login">
            <el-button class="alt-btn" circle :aria-label="t('login.email_login')" @click="tryOpenAltLogin('email')">
              <img :src="iconEmail" alt="" />
            </el-button>
            <el-button v-if="phoneLoginEnabled" class="alt-btn" circle :aria-label="t('login.phone_login')" @click="tryOpenAltLogin('phone')">
              <img :src="iconPhone" alt="" />
            </el-button>
          </div>
        </template>
      </section>
    </main>

    <el-dialog
      v-model="showTermsDialog"
      class="terms-tip-dialog"
      width="420px"
      align-center
      :show-close="false"
      append-to-body
      @close="declineTermsDialog()"
    >
      <template #header>
        <div class="terms-tip-dialog__head">
          <span class="terms-tip-dialog__icon" aria-hidden="true">!</span>
          <span class="terms-tip-dialog__title">{{ t('login.terms_dialog_title') }}</span>
        </div>
      </template>
      <p class="terms-tip-dialog__body">
        {{ t('login.terms_dialog_intro') }}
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
      </p>
      <template #footer>
        <div class="terms-tip-dialog__footer">
          <el-button class="terms-tip-dialog__btn terms-tip-dialog__btn--ghost" @click="declineTermsDialog()">
            {{ t('login.terms_decline') }}
          </el-button>
          <el-button type="primary" class="terms-tip-dialog__btn terms-tip-dialog__btn--primary" @click="agreeTermsDialog()">
            {{ t('login.terms_agree') }}
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import bg1 from '@/assets/login/bg1.webp';
import bg2 from '@/assets/login/bg2.webp';
import logoGrowatt from '@/assets/login/growatt.png';
import iconUser from '@/assets/login/user.png';
import iconPassword from '@/assets/login/password.png';
import iconEmail from '@/assets/login/email.png';
import iconPhone from '@/assets/login/phone.png';
import { ref } from 'vue';
import AccountPickerPanel from './components/AccountPickerPanel.vue';
import ContactOtpPanel from './components/ContactOtpPanel.vue';
import ForgotPasswordPanel from './components/ForgotPasswordPanel.vue';
import ForgotResetPasswordPanel from './components/ForgotResetPasswordPanel.vue';
import { PRIVACY_POLICY_URL, USER_AGREEMENT_URL } from '@/utils/legalLinks';
import { useLogin } from './composables/useLogin';
import { LOCALE_OPTIONS } from '@/i18n';

const topSelectPopperHost = ref<HTMLElement>();

const { t } = useI18n();

const {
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
  emailCodeBusy,
  emailCodeLeft,
  phoneCodeBusy,
  phoneCodeLeft,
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
} = useLogin();
</script>

<style scoped>
@import './styles/login.css';
</style>

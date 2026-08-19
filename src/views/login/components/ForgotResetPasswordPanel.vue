<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import iconLeftArrow from '@/assets/login/leftArrow.png'
import iconPassword from '@/assets/login/password.png'
import { passwordIssueMessageKey, sanitizePasswordInput, type RegisterPasswordIssue } from '@/utils/passwordValidate'
import '../styles/forgot-reset-password.css'

defineProps<{
  newPassword: string
  confirmPassword: string
  busy?: boolean
  canSubmit?: boolean
  formError?: string
  passwordIssue?: RegisterPasswordIssue | null
}>()

const emit = defineEmits<{
  back: []
  'update:newPassword': [value: string]
  'update:confirmPassword': [value: string]
  'blur-new-password': []
  'blur-confirm-password': []
  submit: []
}>()

const { t } = useI18n()
</script>

<template>
  <div class="forgot-reset-panel">
    <div class="forgot-panel__head">
      <el-button class="forgot-panel__back" link @click="emit('back')">
        <img class="forgot-panel__back-arrow" :src="iconLeftArrow" alt="" aria-hidden="true" />
      </el-button>
      <h2 class="forgot-panel__title">{{ t('forgot.set_password_title') }}</h2>
    </div>

    <el-form class="login-form forgot-reset-form" label-position="top" @submit.prevent="emit('submit')">
      <el-form-item>
        <el-input
          :model-value="newPassword"
          size="large"
          type="password"
          show-password
          maxlength="20"
          :placeholder="t('forgot.new_password_placeholder')"
          autocomplete="new-password"
          @update:model-value="emit('update:newPassword', sanitizePasswordInput($event))"
          @blur="emit('blur-new-password')"
        >
          <template #prefix>
            <img class="field-icon" :src="iconPassword" alt="" width="20" height="20" />
          </template>
        </el-input>
        <p v-if="passwordIssue && passwordIssue !== 'ok'" class="field-error">
          {{ t(passwordIssueMessageKey(passwordIssue)) }}
        </p>
      </el-form-item>
      <el-form-item>
        <el-input
          :model-value="confirmPassword"
          size="large"
          type="password"
          show-password
          maxlength="20"
          :placeholder="t('forgot.confirm_password_placeholder')"
          autocomplete="new-password"
          @update:model-value="emit('update:confirmPassword', sanitizePasswordInput($event))"
          @blur="emit('blur-confirm-password')"
        >
          <template #prefix>
            <img class="field-icon" :src="iconPassword" alt="" width="20" height="20" />
          </template>
        </el-input>
      </el-form-item>
      <p class="forgot-reset-hint">{{ t('login.password_rule') }}</p>
      <p v-if="formError" class="form-error">{{ formError }}</p>
      <el-button
        class="login-submit forgot-reset-submit"
        type="primary"
        native-type="submit"
        size="large"
        :loading="busy"
        :disabled="!canSubmit"
      >
        {{ t('login.confirm') }}
      </el-button>
    </el-form>
  </div>
</template>

<style scoped>
@import '../styles/login.css';
@import '../styles/forgot-password.css';
@import '../styles/forgot-reset-password.css';
</style>

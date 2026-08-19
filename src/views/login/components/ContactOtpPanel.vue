<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import iconLeftArrow from '@/assets/login/leftArrow.png'
import iconEmail1 from '@/assets/login/email1.png'
import phoneNumber from '@/assets/login/phoneNumber.png'
import iconVerificationCode from '@/assets/login/VerificationCode.png'

const props = withDefaults(
  defineProps<{
    channel: 'phone' | 'email'
    title: string
    contact: string
    code: string
    busy?: boolean
    formError?: string
    codeBusy?: boolean
    codeLeft?: number
    submitLabel?: string
  }>(),
  {
    busy: false,
    formError: '',
    codeBusy: false,
    codeLeft: 0,
    submitLabel: '',
  },
)

const emit = defineEmits<{
  back: []
  'update:contact': [value: string]
  'update:code': [value: string]
  sendCode: []
  submit: []
}>()

const { t } = useI18n()

const submitText = () => props.submitLabel || t('login.login')
</script>

<template>
  <div class="contact-otp-panel">
    <div class="sub-panel-head">
      <el-button class="sub-back" link @click="emit('back')">
        <img class="sub-back-arrow" :src="iconLeftArrow" alt="" aria-hidden="true" />
      </el-button>
      <h2 class="sub-panel-title">{{ title }}</h2>
    </div>

    <el-form class="login-form" label-position="top" @submit.prevent="emit('submit')">
      <el-form-item>
        <el-input
          v-if="channel === 'email'"
          :model-value="contact"
          size="large"
          :placeholder="t('login.email_placeholder')"
          autocomplete="email"
          @update:model-value="emit('update:contact', $event)"
        >
          <template #prefix>
            <img class="field-icon" :src="iconEmail1" alt="" width="20" height="20" />
          </template>
        </el-input>
        <el-input
          v-else
          :model-value="contact"
          size="large"
          type="tel"
          :placeholder="t('login.phone_placeholder')"
          autocomplete="tel"
          @update:model-value="emit('update:contact', $event)"
        >
          <template #prefix>
            <img class="field-icon" :src="phoneNumber" alt="" width="18" height="18" />
          </template>
        </el-input>
      </el-form-item>
      <div class="sub-code-row">
        <el-form-item class="sub-code-field">
          <el-input
            :model-value="code"
            size="large"
            :placeholder="t('login.code_placeholder')"
            inputmode="numeric"
            autocomplete="one-time-code"
            @update:model-value="emit('update:code', $event)"
          >
            <template #prefix>
              <img
                class="field-icon"
                :src="iconVerificationCode"
                alt=""
                :width="channel === 'phone' ? 18 : 20"
                :height="channel === 'phone' ? 18 : 20"
              />
            </template>
          </el-input>
        </el-form-item>
        <el-button
          class="sub-code-btn"
          type="primary"
          :disabled="codeBusy || codeLeft > 0"
          @click="emit('sendCode')"
        >
          {{ codeLeft > 0 ? `${codeLeft}s` : t('login.get_code') }}
        </el-button>
      </div>
      <p v-if="formError" class="form-error">{{ formError }}</p>
      <el-button
        class="login-submit sub-primary"
        type="primary"
        native-type="submit"
        size="large"
        :loading="busy"
      >
        {{ submitText() }}
      </el-button>
    </el-form>
  </div>
</template>

<style scoped>
@import '../styles/login.css';
</style>

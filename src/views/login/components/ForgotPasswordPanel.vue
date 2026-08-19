<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import iconPhone from '@/assets/login/phone.png'
import iconEmail from '@/assets/login/email.png'
import iconLeftArrow from '@/assets/login/leftArrow.png'
import iconRegionPin from '@/assets/plantList/coordinate.png'
import '../styles/forgot-password.css'

defineProps<{
  regionLabel: string
  showPhoneOption?: boolean
}>()

const emit = defineEmits<{
  back: []
  chooseChannel: [channel: 'phone' | 'email']
}>()

const { t } = useI18n()
</script>

<template>
  <div class="forgot-panel">
    <div class="forgot-panel__head">
      <el-button class="forgot-panel__back" link @click="emit('back')">
        <img class="forgot-panel__back-arrow" :src="iconLeftArrow" alt="" aria-hidden="true" />
      </el-button>
      <h2 class="forgot-panel__title">{{ t('forgot.title') }}</h2>
    </div>

    <p class="forgot-region">
      <span class="forgot-region__prefix">{{ t('forgot.region_prefix') }}</span>
      <span class="forgot-region__country">
        <img class="forgot-region__pin" :src="iconRegionPin" alt="" aria-hidden="true" />
        <span>{{ regionLabel }}</span>
      </span>
    </p>

    <div class="forgot-options">
      <button
        v-if="showPhoneOption !== false"
        type="button"
        class="forgot-option"
        @click="emit('chooseChannel', 'phone')"
      >
        <img class="forgot-option__icon" :src="iconPhone" alt="" />
        <span class="forgot-option__label">{{ t('forgot.via_phone') }}</span>
        <span class="forgot-option__arrow" aria-hidden="true">›</span>
      </button>
      <button type="button" class="forgot-option forgot-option--last" @click="emit('chooseChannel', 'email')">
        <img class="forgot-option__icon" :src="iconEmail" alt="" />
        <span class="forgot-option__label">{{ t('forgot.via_email') }}</span>
        <span class="forgot-option__arrow" aria-hidden="true">›</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CheckCodeAccountItem } from '@/api/auth'
import iconLeftArrow from '@/assets/login/leftArrow.png'
import iconRadioChoose from '@/assets/login/radioChoose.png'
import { defaultAvatar, resolveUserAvatarUrl } from '@/utils/avatar'

defineProps<{
  hint: string
  accounts: CheckCodeAccountItem[]
  selected: CheckCodeAccountItem | null
  busy?: boolean
  formError?: string
}>()

const emit = defineEmits<{
  back: []
  select: [item: CheckCodeAccountItem]
  confirm: []
}>()

const { t } = useI18n()
const avatarFallback = ref(new Set<string>())

function accountKey(item: CheckCodeAccountItem): string {
  return `${item.username}-${item.temporaryToken}`
}

function avatarSrc(item: CheckCodeAccountItem): string {
  if (avatarFallback.value.has(accountKey(item))) return defaultAvatar
  return resolveUserAvatarUrl(item.avatar)
}

function onAvatarError(item: CheckCodeAccountItem) {
  avatarFallback.value.add(accountKey(item))
}

function isSelected(item: CheckCodeAccountItem, selected: CheckCodeAccountItem | null): boolean {
  if (!selected) return false
  return item.username === selected.username && item.temporaryToken === selected.temporaryToken
}
</script>

<template>
  <div class="account-picker">
    <div class="sub-panel-head account-picker-head">
      <el-button class="sub-back" link @click="emit('back')">
        <img class="sub-back-arrow" :src="iconLeftArrow" alt="" aria-hidden="true" />
      </el-button>
      <h2 class="sub-panel-title">{{ t('login.choose_account_title') }}</h2>
    </div>
    <p class="account-picker-hint">{{ hint }}</p>
    <ul class="account-picker-list">
      <li
        v-for="item in accounts"
        :key="accountKey(item)"
        class="account-picker-item"
        :class="{ 'is-selected': isSelected(item, selected) }"
        @click="emit('select', item)"
      >
        <img class="account-picker-avatar" :src="avatarSrc(item)" alt="" @error="onAvatarError(item)" />
        <span class="account-picker-name">{{ item.username }}</span>
        <img
          v-if="isSelected(item, selected)"
          class="account-picker-check"
          :src="iconRadioChoose"
          alt=""
          aria-hidden="true"
        />
      </li>
    </ul>
    <p v-if="formError" class="form-error">{{ formError }}</p>
    <el-button
      type="primary"
      class="login-submit account-picker-submit"
      size="large"
      :loading="busy"
      @click="emit('confirm')"
    >
      {{ t('login.confirm') }}
    </el-button>
  </div>
</template>

<style scoped>
@import '../styles/login.css';
</style>

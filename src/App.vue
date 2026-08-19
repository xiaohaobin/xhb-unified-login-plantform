<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterView } from 'vue-router'
import { resolveElementPlusLocale } from '@/i18n/element-plus-locale'
import { isAppLocale } from '@/i18n'

const { locale } = useI18n()
const elLocale = computed(() => {
  const lang = isAppLocale(locale.value) ? locale.value : 'en'
  return resolveElementPlusLocale(lang)
})
</script>

<template>
  <el-config-provider :locale="elLocale">
    <RouterView />
  </el-config-provider>
</template>

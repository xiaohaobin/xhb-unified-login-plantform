<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { StationKind } from '@/types/station'
import iconCommercial from '@/assets/login/registerTab1.png'
import iconResidential from '@/assets/login/registerTab2.png'
import './add-station-type-dialog.css'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{
  'update:modelValue': [v: boolean]
  select: [kind: StationKind]
}>()

const { t } = useI18n()
const selected = ref<StationKind>('residential')

watch(
  () => props.modelValue,
  (open) => {
    if (open) selected.value = 'residential'
  },
)

function close() {
  emit('update:modelValue', false)
}

function confirm() {
  emit('select', selected.value)
  close()
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    class="add-station-dialog"
    width="520px"
    append-to-body
    :show-close="true"
    @update:model-value="emit('update:modelValue', $event)"
    @close="close"
  >
    <template #header>
      <div class="add-station-dialog__header">
        <h2 class="add-station-dialog__title">{{ t('station.select_station_type') }}</h2>
        <p class="add-station-dialog__hint">{{ t('station.select_station_type_hint') }}</p>
      </div>
    </template>

    <div class="add-station-dialog__list" role="listbox" :aria-label="t('station.select_station_type')">
      <button
        type="button"
        role="option"
        class="add-station-card"
        :class="{ 'is-selected': selected === 'commercial' }"
        :aria-selected="selected === 'commercial'"
        @click="selected = 'commercial'"
      >
        <img class="add-station-card__icon" :src="iconCommercial" alt="" />
        <span class="add-station-card__body">
          <span class="add-station-card__name">{{ t('register.commercial_title') }}</span>
          <span class="add-station-card__desc">{{ t('register.commercial_desc') }}</span>
        </span>
        <span v-if="selected === 'commercial'" class="add-station-card__check" aria-hidden="true">✓</span>
      </button>

      <button
        type="button"
        role="option"
        class="add-station-card"
        :class="{ 'is-selected': selected === 'residential' }"
        :aria-selected="selected === 'residential'"
        @click="selected = 'residential'"
      >
        <img class="add-station-card__icon" :src="iconResidential" alt="" />
        <span class="add-station-card__body">
          <span class="add-station-card__name">{{ t('register.residential') }}</span>
          <span class="add-station-card__desc">{{ t('register.residential_desc') }}</span>
        </span>
        <span v-if="selected === 'residential'" class="add-station-card__check" aria-hidden="true">✓</span>
      </button>
    </div>

    <template #footer>
      <div class="add-station-dialog__footer">
        <el-button @click="close">{{ t('station.cancel') }}</el-button>
        <el-button type="primary" class="add-station-dialog__confirm" @click="confirm">
          {{ t('station.confirm') }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.add-station-dialog :deep(.el-dialog__header) {
  margin-right: 0;
  padding: 20px 24px 8px;
}

.add-station-dialog :deep(.el-dialog__body) {
  padding: 8px 24px 4px;
}

.add-station-dialog :deep(.el-dialog__footer) {
  padding: 12px 24px 20px;
}

.add-station-dialog :deep(.el-dialog__headerbtn) {
  top: 18px;
  right: 18px;
  width: 28px;
  height: 28px;
}
</style>

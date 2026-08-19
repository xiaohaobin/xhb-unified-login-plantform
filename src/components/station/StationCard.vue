<script setup lang="ts">
import type { StationCardDTO } from '@/types/station'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import coverResidential from '@/assets/plantList/household.png'
import coverCommercial from '@/assets/plantList/photovoltaicPanels.png'
import iconCoordinate from '@/assets/plantList/coordinate.png'
import iconSunlight from '@/assets/plantList/sunlight.png'
import iconLightning from '@/assets/plantList/lightning.png'
import iconPv from '@/assets/plantList/Photovoltaics.png'
import iconCharging from '@/assets/plantList/chargingPile.png'

const props = defineProps<{ station: StationCardDTO; clickable?: boolean }>()
const emit = defineEmits<{ open: [] }>()

function onOpen() {
  if (!props.clickable) return
  emit('open')
}

const { t } = useI18n()

const coverStyle = computed(() => {
  const fallback =
    props.station.kind === 'residential' ? coverResidential : coverCommercial
  return {
    backgroundImage: `url(${props.station.imageUrl || fallback})`,
  }
})

const statusClass = computed(() => {
  switch (props.station.status) {
    case 'online':
      return 'is-online'
    case 'fault':
      return 'is-fault'
    default:
      return 'is-offline'
  }
})

const statusText = computed(() => {
  switch (props.station.status) {
    case 'online':
      return t('station.filter_online')
    case 'fault':
      return t('station.filter_fault')
    default:
      return t('station.filter_offline')
  }
})
</script>

<template>
  <article
    class="station-card"
    :class="{ 'is-clickable': clickable }"
    :role="clickable ? 'button' : undefined"
    :tabindex="clickable ? 0 : undefined"
    @click="onOpen"
    @keydown.enter="onOpen"
  >
    <div class="station-card__cover" :style="coverStyle">
      <span class="station-card__badge" :class="statusClass">
        <i class="station-card__dot" aria-hidden="true" />
        {{ statusText }}
      </span>
    </div>
    <div class="station-card__body">
      <h3 class="station-card__name">{{ station.name }}</h3>
      <p class="station-card__addr">
        <img class="station-card__addr-ic" :src="iconCoordinate" alt="" />
        <span>{{ station.address }}</span>
      </p>
      <ul v-if="station.kind === 'residential'" class="station-card__metrics">
        <li>
          <span class="station-card__metric-l">
            <img :src="iconSunlight" alt="" />
            {{ t('station.metric_today_pv') }}
          </span>
          <span class="station-card__metric-v">{{ station.todayPv }}</span>
        </li>
        <li>
          <span class="station-card__metric-l">
            <img :src="iconLightning" alt="" />
            {{ t('station.metric_total_pv') }}
          </span>
          <span class="station-card__metric-v">{{ station.totalPv }}</span>
        </li>
        <li>
          <span class="station-card__metric-l">
            <img :src="iconPv" alt="" />
            {{ t('station.metric_capacity') }}
          </span>
          <span class="station-card__metric-v">{{ station.capacity }}</span>
        </li>
      </ul>
      <ul v-else class="station-card__metrics">
        <li>
          <span class="station-card__metric-l">
            <img :src="iconSunlight" alt="" />
            {{ t('station.metric_today_generation') }}
          </span>
          <span class="station-card__metric-v">{{ station.todayPv }}</span>
        </li>
        <li>
          <span class="station-card__metric-l">
            <img class="station-card__metric-ic--charge" :src="iconCharging" alt="" />
            {{ t('station.metric_today_charge') }}
          </span>
          <span class="station-card__metric-v">{{ station.todayCharge }}</span>
        </li>
        <li>
          <span class="station-card__metric-l">
            <img class="station-card__metric-ic--discharge" :src="iconLightning" alt="" />
            {{ t('station.metric_today_discharge') }}
          </span>
          <span class="station-card__metric-v">{{ station.todayDischarge }}</span>
        </li>
      </ul>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { filterStationsByStatus, useStationStore } from '@/stores/station'
import { useLanguage } from '@/composables/useLanguage'
import { applyUrlLanguageParam, resolveGuestLocale } from '@/utils/envLocale'
import { LOCALE_OPTIONS, type AppLocale } from '@/i18n'
import type { StationCardDTO, StationKind, StationStatusFilter } from '@/types/station'
import StationCard from '@/components/station/StationCard.vue'
import AddStationTypeDialog from '@/components/station/AddStationTypeDialog.vue'
import {
  buildCommercialStationViewUrl,
  buildResidentialStationViewUrl,
  openAddStation,
  useResidentialSsoJump,
} from '@/api/station'
import { ApiBusinessError } from '@/utils/apiError'
import { useInfiniteScroll } from '@/composables/useInfiniteScroll'
import logoGrowatt from '@/assets/login/growatt.png'
import iconLanguage from '@/assets/plantList/language.png'
import iconSearch from '@/assets/plantList/search.png'
import iconHuyong from '@/assets/plantList/huyong.png'
import iconHuyongGrey from '@/assets/plantList/huyongGrey.png'
import iconChargingPile from '@/assets/plantList/chargingPile.png'
import iconChargingPileGrey from '@/assets/plantList/chargingPileGrey.png'
import iconAdd from '@/assets/plantList/add.png'
import { defaultAvatar } from '@/utils/avatar'
import iconUnfoldArrow from '@/assets/plantList/unfoldArrow.png'
import imgLoadFailed from '@/assets/plantList/dataFailed.png'
import imgNoPlant from '@/assets/plantList/noPlant.png'
import imgNoSomePlant from '@/assets/plantList/noSomePlant.png'
import imgAddWhite from '@/assets/plantList/addWhite.png'
import './station-list.css'

const { t, locale } = useI18n()
const { setGuestLocale, initGuestFromEnv } = useLanguage()
const auth = useAuthStore()
const station = useStationStore()
const router = useRouter()

const tab = ref<StationKind>('residential')
const showTypeDialog = ref(false)
const sentinelEl = ref<HTMLElement | null>(null)
const searchInput = ref('')
const retrying = ref(false)
const addingStation = ref(false)

const urlLang = applyUrlLanguageParam()

function onLocaleChange(next: AppLocale) {
  setGuestLocale(next)
}

function resolveAccountName(): string {
  const name = auth.userInfo?.accountName?.trim() || auth.displayName?.trim()
  if (!name) throw new Error('missing account name')
  return name
}

async function bootstrapStations(refetch = false) {
  if (refetch) {
    station.invalidatePlants()
    await station.bootstrap(resolveAccountName())
    return
  }
  if (!station.bootstrapped) {
    await station.bootstrap(resolveAccountName())
  }
}

onMounted(async () => {
  initGuestFromEnv(urlLang, resolveGuestLocale())
  searchInput.value = ''
  document.addEventListener('visibilitychange', onPageVisible)
  await tryBootstrapStations()
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onPageVisible)
})

watch(
  () => auth.userInfo?.accountName ?? auth.displayName,
  () => {
    if (!station.bootstrapped) void tryBootstrapStations()
  },
)

async function tryBootstrapStations() {
  try {
    await bootstrapStations()
  } catch {
    /* userInfo 未就绪时由 watch / 路由 restoreSession 再次触发 */
  }
}

/** 户用等平台退出会使统一登录 token 失效，需重新校验后再跳转或停留首页 */
async function ensureSessionOrLogin(): Promise<boolean> {
  const ok = await auth.restoreSession()
  if (ok) return true
  station.invalidatePlants()
  await router.replace({ name: 'login' })
  return false
}

function onPageVisible() {
  if (document.visibilityState !== 'visible') return
  void ensureSessionOrLogin()
}

const resCount = computed(() => station.resTotal)
const comCount = computed(() => station.comTotal)

const sourceList = computed(() =>
  tab.value === 'residential' ? station.residentialSource : station.commercialSource,
)

/** 状态筛选：仅前端过滤，不调接口 */
const statusCounts = computed(() =>
  tab.value === 'residential' ? station.resStatusCounts : station.comStatusCounts,
)

const list = computed(() =>
  filterStationsByStatus(sourceList.value, station.statusFilter),
)

const hasMore = computed(() =>
  tab.value === 'residential' ? station.resHasMore : station.comHasMore,
)

const loading = computed(() =>
  tab.value === 'residential' ? station.resLoading : station.comLoading,
)

const sectionError = computed(() =>
  tab.value === 'residential' ? station.resError : station.comError,
)

/** 首次拉取电站列表失败（接口/网络异常） */
const showLoadErrorPanel = computed(
  () =>
    !station.resLoading &&
    !station.comLoading &&
    station.resError === 'failed' &&
    station.comError === 'failed' &&
    !station.residentialSource.length &&
    !station.commercialSource.length,
)

const tabLoaded = computed(() =>
  tab.value === 'residential' ? station.resLoaded : station.comLoaded,
)

/** 户用、工商业均无电站（图一） */
const emptyAllTypes = computed(
  () =>
    station.resLoaded &&
    station.comLoaded &&
    !station.resLoading &&
    !station.comLoading &&
    !sectionError.value &&
    station.resTotal === 0 &&
    station.comTotal === 0 &&
    !station.keyword &&
    station.statusFilter === 'all',
)

/** 仅当前类型无电站，另一类型有数据（图二） */
const emptyCurrentTypeOnly = computed(() => {
  if (emptyAllTypes.value) return false
  const otherHasData =
    tab.value === 'residential' ? station.comTotal > 0 : station.resTotal > 0
  return (
    tabLoaded.value &&
    !loading.value &&
    !sectionError.value &&
    sourceList.value.length === 0 &&
    !station.keyword &&
    station.statusFilter === 'all' &&
    otherHasData
  )
})

const filteredEmpty = computed(() => {
  if (emptyAllTypes.value) return false
  return (
    !loading.value &&
    !sectionError.value &&
    list.value.length === 0 &&
    ((station.keyword || '').length > 0 || station.statusFilter !== 'all')
  )
})

const showTypeEmpty = computed(() => emptyCurrentTypeOnly.value || filteredEmpty.value)

const userLabel = computed(() => auth.displayName || t('station.admin'))

async function logout() {
  station.invalidatePlants()
  await auth.logout()
  router.replace('/login')
}

function stationJumpContext() {
  return {
    loginName: auth.userInfo?.accountName ?? auth.displayName ?? undefined,
    userId: auth.userInfo?.id ?? auth.userExpand?.userId,
  }
}

async function openAdd(kind: StationKind) {
  if (addingStation.value) return
  addingStation.value = true
  try {
    const accountName = resolveAccountName()
    await openAddStation(kind, accountName, stationJumpContext())
  } catch (err) {
    const msg =
      err instanceof ApiBusinessError
        ? err.message
        : t('station.load_failed')
    ElMessage.error(msg)
  } finally {
    addingStation.value = false
  }
}

function canOpenStationCard(s: StationCardDTO): boolean {
  if (s.kind === 'residential') return useResidentialSsoJump()
  return !!buildCommercialStationViewUrl(s.id, stationJumpContext())
}

async function openStation(s: StationCardDTO) {
  if (!(await ensureSessionOrLogin())) return
  const url =
    s.kind === 'residential'
      ? buildResidentialStationViewUrl(s.id, stationJumpContext())
      : buildCommercialStationViewUrl(s.id, stationJumpContext())
  if (!url) return
  if (s.kind === 'commercial') {
    console.log('[station] 工商储电站跳转地址:', url)
  }
  window.open(url, '_blank', 'noopener')
}

async function switchTab(next: StationKind) {
  if (tab.value === next) return
  tab.value = next
  await station.refreshTabOnSwitch(next)
}

function setStatusFilter(next: StationStatusFilter) {
  if (station.statusFilter === next) return
  station.statusFilter = next
}

async function applySearch() {
  if (station.isTabSwitchPending() || station.isTabLoading(tab.value)) return
  station.keyword = searchInput.value.trim()
  await station.reloadCurrentTab(tab.value)
}

async function resetSearch() {
  if (station.isTabSwitchPending() || station.isTabLoading(tab.value)) return
  searchInput.value = ''
  station.keyword = ''
  station.statusFilter = 'all'
  await station.reloadCurrentTab(tab.value)
}

async function retrySection() {
  if (tab.value === 'residential') await station.loadResidential(false)
  else await station.loadCommercial(false)
}

async function retryAll() {
  retrying.value = true
  try {
    await bootstrapStations(true)
  } finally {
    retrying.value = false
  }
}

async function loadMore() {
  if (!station.hasAccountName()) {
    await tryBootstrapStations()
    if (!station.hasAccountName()) return
  }
  if (tab.value === 'residential') void station.loadResidential(true)
  else void station.loadCommercial(true)
}

useInfiniteScroll(
  sentinelEl,
  () => void loadMore(),
  () =>
    station.bootstrapped &&
    station.hasAccountName() &&
    hasMore.value &&
    !loading.value &&
    !sectionError.value,
)
</script>

<template>
  <div class="plant-page">
    <header class="plant-header">
      <div class="plant-header__brand">
        <img class="plant-header__logo" :src="logoGrowatt" alt="Growatt" />
        <h1 class="plant-header__title">{{ t('station.system_title') }}</h1>
      </div>
      <div class="plant-header__actions">
        <el-dropdown trigger="click" @command="onLocaleChange">
          <button type="button" class="plant-header__lang-btn" :aria-label="t('station.language')">
            <img class="plant-header__lang-ic" :src="iconLanguage" alt="" />
          </button>
          <template #dropdown>
            <el-dropdown-menu class="plant-lang-dropdown">
              <el-dropdown-item
                v-for="opt in LOCALE_OPTIONS"
                :key="opt.value"
                :command="opt.value"
                :disabled="locale === opt.value"
              >
                {{ opt.label }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <button type="button" class="plant-header__add" @click="showTypeDialog = true">
          <img class="plant-header__add-ic" :src="iconAdd" alt="" />
          {{ t('station.add_station') }}
        </button>
        <el-dropdown
          trigger="click"
          popper-class="plant-user-dropdown"
          @command="(cmd: string) => cmd === 'logout' && logout()"
        >
          <span class="plant-header__user">
            <img class="plant-header__avatar" :src="defaultAvatar" alt="" />
            {{ userLabel }}
            <img class="plant-header__caret" :src="iconUnfoldArrow" alt="" aria-hidden="true" />
          </span>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="logout" class="plant-user-dropdown__logout">
                {{ t('station.logout') }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </header>

    <main class="plant-main" :class="{ 'plant-main--empty-all': emptyAllTypes }">
      <div class="plant-content">
      <section v-if="!emptyAllTypes" class="plant-panel">
        <div class="plant-toolbar">
          <div class="plant-tabs">
            <button
              type="button"
              class="plant-tab"
              :class="{ 'is-active': tab === 'residential' }"
              @click="switchTab('residential')"
            >
              <img
                class="plant-tab__ic"
                :src="tab === 'residential' ? iconHuyong : iconHuyongGrey"
                alt=""
              />
              {{ t('station.tab_residential') }} ({{ resCount }})
            </button>
            <button
              type="button"
              class="plant-tab"
              :class="{ 'is-active': tab === 'commercial' }"
              @click="switchTab('commercial')"
            >
              <img
                class="plant-tab__ic"
                :src="tab === 'commercial' ? iconChargingPile : iconChargingPileGrey"
                alt=""
              />
              {{ t('station.tab_commercial') }} ({{ comCount }})
            </button>
          </div>
          <div class="plant-search">
            <el-input
              v-model="searchInput"
              class="plant-search__input"
              clearable
              :placeholder="t('station.search_placeholder')"
              @keyup.enter="applySearch"
            >
              <template #prefix>
                <img class="plant-search__prefix" :src="iconSearch" alt="" />
              </template>
            </el-input>
            <el-button type="primary" class="plant-search__btn plant-search__btn--primary" @click="applySearch">
              {{ t('station.query') }}
            </el-button>
            <el-button class="plant-search__btn plant-search__btn--ghost" @click="resetSearch">
              {{ t('station.reset') }}
            </el-button>
          </div>
        </div>

        <div class="plant-status-bar">
          <button
            type="button"
            class="plant-status-pill"
            :class="{ 'is-active': station.statusFilter === 'all' }"
            @click="setStatusFilter('all')"
          >
            {{ t('station.filter_all') }} ({{ statusCounts.all }})
          </button>
          <button
            type="button"
            class="plant-status-pill"
            :class="{ 'is-active': station.statusFilter === 'online' }"
            @click="setStatusFilter('online')"
          >
            <span class="plant-status-pill__dot plant-status-pill__dot--online" />
            {{ t('station.filter_online') }} ({{ statusCounts.online }})
          </button>
          <button
            type="button"
            class="plant-status-pill"
            :class="{ 'is-active': station.statusFilter === 'fault' }"
            @click="setStatusFilter('fault')"
          >
            <span class="plant-status-pill__dot plant-status-pill__dot--fault" />
            {{ t('station.filter_fault') }} ({{ statusCounts.fault }})
          </button>
          <button
            type="button"
            class="plant-status-pill"
            :class="{ 'is-active': station.statusFilter === 'offline' }"
            @click="setStatusFilter('offline')"
          >
            <span class="plant-status-pill__dot plant-status-pill__dot--offline" />
            {{ t('station.filter_offline') }} ({{ statusCounts.offline }})
          </button>
        </div>
      </section>

      <section v-if="showLoadErrorPanel" class="plant-load-error" aria-live="polite">
        <img class="plant-load-error__img" :src="imgLoadFailed" alt="" />
        <h2 class="plant-load-error__title">{{ t('station.load_failed') }}</h2>
        <p class="plant-load-error__desc">{{ t('station.load_failed_desc') }}</p>
        <el-button
          type="primary"
          class="plant-load-error__btn plant-search__btn--primary"
          :loading="retrying"
          @click="retryAll"
        >
          {{ t('station.retry') }}
        </el-button>
      </section>

      <template v-else>
        <div v-if="emptyAllTypes" class="plant-empty plant-empty--all">
          <img class="plant-empty__img" :src="imgNoPlant" alt="" />
          <p class="plant-empty__text">{{ t('station.no_stations') }}</p>
          <el-button type="primary" class="plant-empty__btn plant-search__btn--green" @click="showTypeDialog = true">
            <img class="plant-empty__btn-ic" :src="imgAddWhite" alt="" />
            {{ t('station.add_station') }}
          </el-button>
        </div>

        <div v-else-if="showTypeEmpty" class="plant-empty plant-empty--type">
          <img class="plant-empty__img" :src="imgNoSomePlant" alt="" />
          <p class="plant-empty__text">{{ t('station.no_match') }}</p>
        </div>

        <div v-else class="plant-grid">
          <StationCard
            v-for="s in list"
            :key="s.id"
            :station="s"
            :clickable="canOpenStationCard(s)"
            @open="openStation(s)"
          />
        </div>

        <div v-if="sectionError" class="plant-foot plant-foot--err">
          <span>{{ t('station.load_more_failed') }}</span>
          <button type="button" class="plant-foot__retry" @click="retrySection">{{ t('station.retry') }}</button>
        </div>

        <div ref="sentinelEl" class="plant-sentinel" />

        <p v-if="!hasMore && list.length > 0 && !sectionError" class="plant-foot">{{ t('station.all_loaded') }}</p>
        <p v-if="loading && list.length > 0" class="plant-foot">{{ t('station.query') }}…</p>
      </template>
      </div>
    </main>

    <AddStationTypeDialog v-model="showTypeDialog" @select="openAdd" />
  </div>
</template>

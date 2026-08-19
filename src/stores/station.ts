import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  fetchCommercialStations,
  fetchResidentialStations,
} from '@/api/station'
import type {
  StationCardDTO,
  StationKind,
  StationStatusCounts,
  StationStatusFilter,
} from '@/types/station'

const PAGE_SIZE = 20

type LoadError = 'failed' | null

const EMPTY_STATUS_COUNTS = (): StationStatusCounts => ({
  all: 0,
  online: 0,
  fault: 0,
  offline: 0,
})

export function filterStationsByStatus(
  items: StationCardDTO[],
  status: StationStatusFilter,
): StationCardDTO[] {
  if (status === 'all') return items
  return items.filter((p) => p.status === status)
}

export const useStationStore = defineStore('station', () => {
  /** 接口拉取的原始列表（未按在线/故障/离线筛选） */
  const residentialSource = ref<StationCardDTO[]>([])
  const commercialSource = ref<StationCardDTO[]>([])
  const resTotal = ref(0)
  const comTotal = ref(0)
  const resNextPage = ref(1)
  const comNextPage = ref(1)
  const resHasMore = ref(true)
  const comHasMore = ref(true)
  const resLoading = ref(false)
  const comLoading = ref(false)
  const resError = ref<LoadError>(null)
  const comError = ref<LoadError>(null)
  const resLoaded = ref(false)
  const comLoaded = ref(false)
  const keyword = ref('')
  const statusFilter = ref<StationStatusFilter>('all')
  const bootstrapped = ref(false)
  /** Tab 切换触发的请求进行中（全局互斥，防止连点重复请求） */
  const tabSwitchInFlight = ref(false)
  let cachedAccountName: string | null = null

  const resStatusCounts = ref<StationStatusCounts>(EMPTY_STATUS_COUNTS())
  const comStatusCounts = ref<StationStatusCounts>(EMPTY_STATUS_COUNTS())

  function resetResidential() {
    residentialSource.value = []
    resNextPage.value = 1
    resHasMore.value = true
    resError.value = null
    resTotal.value = 0
    resStatusCounts.value = EMPTY_STATUS_COUNTS()
    resLoaded.value = false
  }

  function resetCommercial() {
    commercialSource.value = []
    comNextPage.value = 1
    comHasMore.value = true
    comError.value = null
    comTotal.value = 0
    comStatusCounts.value = EMPTY_STATUS_COUNTS()
    comLoaded.value = false
  }

  function resetAll() {
    resetResidential()
    resetCommercial()
  }

  function hasAccountName(): boolean {
    return !!cachedAccountName
  }

  async function loadResidential(append: boolean) {
    if (resLoading.value) return
    if (!cachedAccountName) return
    if (!append) resetResidential()
    if (append && !resHasMore.value) return

    resLoading.value = true
    resError.value = null
    const page = resNextPage.value
    try {
      const data = await fetchResidentialStations({
        page,
        pageSize: PAGE_SIZE,
        accountName: cachedAccountName,
        keyword: keyword.value || undefined,
      })
      residentialSource.value = append
        ? residentialSource.value.concat(data.items)
        : data.items
      if (data.statusCounts) resStatusCounts.value = data.statusCounts
      resTotal.value = data.statusCounts?.all ?? data.total
      resHasMore.value = data.hasMore ?? false
      resNextPage.value = page + 1
      resLoaded.value = true
    } catch {
      resError.value = 'failed'
    } finally {
      resLoading.value = false
    }
  }

  async function loadCommercial(append: boolean) {
    if (comLoading.value) return
    if (!cachedAccountName) return
    if (!append) resetCommercial()
    if (append && !comHasMore.value) return

    comLoading.value = true
    comError.value = null
    const page = comNextPage.value
    try {
      const data = await fetchCommercialStations({
        page,
        pageSize: PAGE_SIZE,
        accountName: cachedAccountName,
        keyword: keyword.value || undefined,
      })
      commercialSource.value = append
        ? commercialSource.value.concat(data.items)
        : data.items
      if (data.statusCounts) comStatusCounts.value = data.statusCounts
      comTotal.value = data.statusCounts?.all ?? data.total
      comHasMore.value = data.hasMore ?? false
      comNextPage.value = page + 1
      comLoaded.value = true
    } catch {
      comError.value = 'failed'
    } finally {
      comLoading.value = false
    }
  }

  function isTabLoading(kind: StationKind): boolean {
    return kind === 'residential' ? resLoading.value : comLoading.value
  }

  function isTabSwitchPending(): boolean {
    return tabSwitchInFlight.value
  }

  /**
   * 切换 Tab 时刷新对应列表：
   * - 上一次切换请求未完成前不再发请求
   * - 上一次已完成后再次切换会重新请求
   */
  async function refreshTabOnSwitch(kind: StationKind) {
    if (tabSwitchInFlight.value || isTabLoading(kind)) return
    tabSwitchInFlight.value = true
    try {
      if (kind === 'residential') {
        await loadResidential(false)
      } else {
        await loadCommercial(false)
      }
    } finally {
      tabSwitchInFlight.value = false
    }
  }

  /** 进入首页：户用 + 工商业各请求一次 */
  async function bootstrap(accountName: string) {
    const name = accountName.trim()
    if (!name) return
    cachedAccountName = name
    bootstrapped.value = true
    keyword.value = ''
    statusFilter.value = 'all'
    resetAll()
    await Promise.allSettled([loadResidential(false), loadCommercial(false)])
  }

  /** 搜索：仅刷新当前 Tab 对应接口 */
  async function reloadCurrentTab(kind: StationKind) {
    if (isTabLoading(kind)) return
    if (kind === 'residential') {
      await loadResidential(false)
      return
    }
    await loadCommercial(false)
  }

  function invalidatePlants() {
    cachedAccountName = null
    bootstrapped.value = false
    keyword.value = ''
    statusFilter.value = 'all'
    resetAll()
  }

  return {
    bootstrapped,
    residentialSource,
    commercialSource,
    resTotal,
    comTotal,
    resStatusCounts,
    comStatusCounts,
    resHasMore,
    comHasMore,
    resLoading,
    comLoading,
    resLoaded,
    comLoaded,
    resError,
    comError,
    keyword,
    statusFilter,
    isTabLoading,
    isTabSwitchPending,
    hasAccountName,
    refreshTabOnSwitch,
    resetAll,
    loadResidential,
    loadCommercial,
    bootstrap,
    reloadCurrentTab,
    invalidatePlants,
  }
})

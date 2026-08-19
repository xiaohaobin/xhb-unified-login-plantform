import { http } from '@/api/http'
import { assertShineOk, type ShineApiResponse } from '@/api/shine'
import { formatPlantCapacity, formatPlantCumulativePvEnergy, formatCommercialPlantEnergy, formatPlantEnergy } from '@/utils/plantMetrics'
import type { StationCardDTO, StationKind, StationOnlineStatus, StationStatusCounts } from '@/types/station'

/** 户用 sysId=1，工商储 sysId=4（与注册 systemTypeList 一致） */
export const PLANT_SYS_ID_RESIDENTIAL = 1
export const PLANT_SYS_ID_COMMERCIAL = 4

/** queryBySystem 列表项 */
export interface ShinePlantListItem {
  plantId?: number | string
  id?: number | string
  plantName?: string
  name?: string
  address?: string
  pic?: string | null
  todayPvPower?: number | string | null
  cumulativePvPower?: number | string | null
  pvCapacity?: number | string | null
  /** 工商储：今日发电（kWh 基准） */
  todayPower?: number | string | null
  /** 工商储：今日充电（kWh 基准） */
  todayCharging?: number | string | null
  /** 工商储：今日放电（kWh 基准） */
  todayDischarging?: number | string | null
  plantStatus?: number | string
  plantType?: number | string
  [key: string]: unknown
}

export interface QueryPlantsBySystemParams {
  current: number
  size: number
  accountName: string
  sysId: number
  plantName?: string
}

export interface QueryPlantsBySystemPage {
  records: ShinePlantListItem[]
  total: number
  current: number
  size: number
  pages?: number
  statusCounts: StationStatusCounts
}

const useMock = import.meta.env.VITE_USE_MOCK === 'true'

/** plantStatus: 0 离线，1 在线，2 故障 */
function mapStatus(raw: ShinePlantListItem): StationOnlineStatus {
  const v = Number(raw.plantStatus)
  if (v === 1) return 'online'
  if (v === 2) return 'fault'
  return 'offline'
}

function mapKind(sysId?: number): StationKind {
  if (sysId === PLANT_SYS_ID_RESIDENTIAL) return 'residential'
  if (sysId === PLANT_SYS_ID_COMMERCIAL) return 'commercial'
  return 'commercial'
}

/** 工商储列表：今日发电 / 今日充电 / 今日放电（kWh 基准，2 位小数自动换单位） */
function pickPlantField(raw: ShinePlantListItem, keys: string[]): unknown {
  for (const key of keys) {
    const v = raw[key]
    if (typeof v === 'number' && !Number.isNaN(v)) return v
    if (typeof v === 'string' && v.trim() !== '') return v
  }
  return null
}

function mapPlantMetrics(raw: ShinePlantListItem, sysId?: number) {
  if (sysId === PLANT_SYS_ID_RESIDENTIAL) {
    return {
      todayPv: formatPlantEnergy(raw.todayPvPower),
      totalPv: formatPlantCumulativePvEnergy(raw.cumulativePvPower),
      capacity: formatPlantCapacity(raw.pvCapacity),
    }
  }
  return {
    todayPv: formatCommercialPlantEnergy(pickPlantField(raw, ['todayPower'])),
    todayCharge: formatCommercialPlantEnergy(pickPlantField(raw, ['todayCharging'])),
    todayDischarge: formatCommercialPlantEnergy(pickPlantField(raw, ['todayDischarging'])),
  }
}

export function mapPlantToStationCard(
  raw: ShinePlantListItem,
  sysId?: number,
): StationCardDTO {
  const name = String(raw.plantName ?? raw.name ?? '—')
  const id = String(raw.plantId ?? raw.id ?? name)
  return {
    id,
    kind: mapKind(sysId),
    name,
    address: String(raw.address ?? '—'),
    imageUrl: raw.pic ?? undefined,
    status: mapStatus(raw),
    ...mapPlantMetrics(raw, sysId),
  }
}

function parseCount(value: unknown, fallback = 0): number {
  if (value == null || value === '') return fallback
  const n = Number(value)
  return Number.isNaN(n) ? fallback : n
}

function mockStatus(i: number): number {
  const m = i % 3
  if (m === 0) return 1
  if (m === 1) return 2
  return 0
}

function mockPlantsBySystem(sysId: number, current: number, size: number): QueryPlantsBySystemPage {
  const kind = sysId === PLANT_SYS_ID_RESIDENTIAL ? 'residential' : 'commercial'
  const all: ShinePlantListItem[] = Array.from({ length: 12 }).map((_, i) => ({
    plantName:
      kind === 'residential'
        ? `张家湾户用电站${i > 0 ? ` ${i + 1}` : ''}`
        : `通州工商业电站${i > 0 ? ` ${i + 1}` : ''}`,
    address:
      kind === 'residential'
        ? `北京市通州区张家湾镇${i + 1}街道282号`
        : `北京市通州区示例园区${i + 1}号`,
    plantStatus: mockStatus(i),
    todayPvPower: 18.6 + i * 0.3,
    ...(kind === 'residential'
      ? {
          cumulativePvPower: 4200 + i * 100,
          pvCapacity: 4200 + i * 50,
        }
      : {
          todayPower: i % 3 === 0 ? 0 : 18.6 + i * 0.3,
          todayCharging: i % 3 === 1 ? 0 : 12.5 + i * 0.2,
          todayDischarging: i % 3 === 2 ? 0 : 8.3 + i * 0.15,
        }),
  }))
  const start = (current - 1) * size
  const records = all.slice(start, start + size)
  const total = all.length
  const pages = Math.ceil(total / size)
  return {
    records,
    total,
    current,
    size,
    pages,
    statusCounts: {
      all: total,
      online: 4,
      fault: 4,
      offline: 4,
    },
  }
}

interface QueryBySystemDataRaw {
  plantDTOList?: ShinePlantListItem[]
  records?: ShinePlantListItem[]
  list?: ShinePlantListItem[]
  total?: number
  current?: number
  size?: number
  pages?: number
  allNum?: number | string
  onlineNum?: number | string
  faultNum?: number | string
  lostNum?: number | string
}

function parseQueryPage(
  data: QueryBySystemDataRaw | ShinePlantListItem[],
  fallbackCurrent: number,
  fallbackSize: number,
): QueryPlantsBySystemPage {
  if (Array.isArray(data)) {
    const total = data.length
    return {
      records: data,
      total,
      current: fallbackCurrent,
      size: fallbackSize,
      pages: Math.ceil(total / fallbackSize) || 1,
      statusCounts: { all: total, online: 0, fault: 0, offline: 0 },
    }
  }

  const records = Array.isArray(data.plantDTOList)
    ? data.plantDTOList
    : Array.isArray(data.records)
      ? data.records
      : Array.isArray(data.list)
        ? data.list
        : []

  const total =
    data.allNum != null && data.allNum !== ''
      ? parseCount(data.allNum)
      : typeof data.total === 'number'
        ? data.total
        : records.length
  const current = typeof data.current === 'number' ? data.current : fallbackCurrent
  const size = typeof data.size === 'number' ? data.size : fallbackSize
  const pages =
    typeof data.pages === 'number'
      ? data.pages
      : Math.ceil(total / size) || 1

  const statusCounts: StationStatusCounts = {
    all: parseCount(data.allNum, total),
    online: parseCount(data.onlineNum),
    fault: parseCount(data.faultNum),
    offline: parseCount(data.lostNum),
  }

  return { records, total, current, size, pages, statusCounts }
}

/**
 * 按系统分页查询电站列表
 * POST /shine-plant/plant/queryBySystem
 */
export async function fetchPlantsBySystemApi(
  params: QueryPlantsBySystemParams,
): Promise<QueryPlantsBySystemPage> {
  if (useMock) {
    await new Promise((r) => setTimeout(r, 200))
    return mockPlantsBySystem(params.sysId, params.current, params.size)
  }

  const { data: body } = await http.post<ShineApiResponse<QueryBySystemDataRaw | ShinePlantListItem[]>>(
    '/shine-plant/plant/queryBySystem',
    {
      current: params.current,
      size: params.size,
      accountName: params.accountName,
      sysId: params.sysId,
      plantName: params.plantName ?? '',
    },
    { timeout: 90_000 },
  )

  const data = assertShineOk(body, '获取电站列表失败')
  return parseQueryPage(data, params.current, params.size)
}

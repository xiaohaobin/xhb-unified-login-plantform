/** 电站类型：户用 / 工商储 */
export type StationKind = 'residential' | 'commercial'

export type StationOnlineStatus = 'online' | 'fault' | 'offline'

export type StationStatusFilter = 'all' | StationOnlineStatus

export interface StationCardDTO {
  id: string
  kind: StationKind
  name: string
  address: string
  imageUrl?: string
  status: StationOnlineStatus
  todayPv: string
  /** 户用：累计光伏发电 */
  totalPv?: string
  /** 户用：光伏容量 */
  capacity?: string
  /** 工商储：今日充电 */
  todayCharge?: string
  /** 工商储：今日放电 */
  todayDischarge?: string
}

/** 接口返回的各状态电站数量 */
export interface StationStatusCounts {
  all: number
  online: number
  fault: number
  offline: number
}

export interface PagedStations {
  items: StationCardDTO[]
  total: number
  page: number
  pageSize: number
  /** 服务端是否还有下一页 */
  hasMore?: boolean
  /** 各状态数量（来自接口 onlineNum / faultNum / lostNum / allNum） */
  statusCounts?: StationStatusCounts
}

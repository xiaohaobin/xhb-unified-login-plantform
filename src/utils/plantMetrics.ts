/** 发电类数值（基准 kWh）：0–999.99 kWh；1000–999999.99 MWh；≥1000000 GWh */
export function formatPlantEnergy(value: unknown): string {
  const n = parseMetricNumber(value)
  if (n == null) return '—'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)} GWh`
  if (n >= 1000) return `${(n / 1000).toFixed(2)} MWh`
  return `${n.toFixed(2)} kWh`
}

/** 户用累计光伏发电（基准 kWh）：kWh / MWh / GWh（最大 GWh） */
export function formatPlantCumulativePvEnergy(value: unknown): string {
  return formatPlantEnergy(value)
}

/** 户用光伏容量（后端基准 Wp，展示最小单位 kWp）：0–999.99 kWp；1000–999999.99 MWp；≥1000000 GWp */
export function formatPlantCapacity(value: unknown): string {
  const wp = parseMetricNumber(value)
  if (wp == null) return '—'
  const kWp = wp / 1000
  if (kWp >= 1_000_000) return `${(kWp / 1_000_000).toFixed(2)} GWp`
  if (kWp >= 1000) return `${(kWp / 1000).toFixed(2)} MWp`
  return `${kWp.toFixed(2)} kWp`
}

function parseMetricNumber(value: unknown): number | null {
  if (value == null || value === '') return null
  const n = Number(value)
  return Number.isNaN(n) ? null : n
}

/** 工商储指标：0 展示数值与单位；字段为空展示 — */
export function formatCommercialPlantEnergy(value: unknown): string {
  return formatPlantEnergy(value)
}

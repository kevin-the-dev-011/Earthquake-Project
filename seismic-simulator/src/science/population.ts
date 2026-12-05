/**
 * Population layer.
 *
 * Primary source: 2020 Decennial Census block groups served by the Census Bureau's TIGERweb ArcGIS REST service
 * (TIGERweb/Tracts_Blocks, layer 11 "Census Block Groups", Census 2020 vintage). Each block group carries
 * POP100 (2020 count) and CENTLAT / CENTLON (geographic centroid). No API key is needed.
 *
 * Fallback: a rough metropolitan-area density model, used only when TIGERweb cannot be reached. Results computed
 * from the fallback are labelled "Estimated" in the UI.
 */
import { type LatLng, bboxAround, haversineKm } from './geo.ts'

export interface PopCell extends LatLng {
  pop: number
}
export interface PopulationResult {
  cells: PopCell[]
  source: 'census2020' | 'estimate'
  note?: string
}

const TIGER_BG_LAYER =
  'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Tracts_Blocks/MapServer/11/query'
const PAGE = 5000

function tigerParams(bbox: ReturnType<typeof bboxAround>, extra: Record<string, string>) {
  return new URLSearchParams({
    where: 'POP100>0',
    geometry: `${bbox.west},${bbox.south},${bbox.east},${bbox.north}`,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    f: 'json',
    ...extra,
  })
}

async function getJson(url: string, signal?: AbortSignal, timeoutMs = 30000): Promise<any> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  const onAbort = () => ctrl.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    const r = await fetch(url, { signal: ctrl.signal })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const j = await r.json()
    if (j?.error) throw new Error(j.error.message ?? 'service error')
    return j
  } finally {
    clearTimeout(t)
    signal?.removeEventListener('abort', onAbort)
  }
}

export async function fetchCensusBlockGroups(
  center: LatLng,
  radiusKm: number,
  onProgress?: (msg: string) => void,
  signal?: AbortSignal,
): Promise<PopulationResult> {
  const bbox = bboxAround(center, radiusKm)
  onProgress?.('Counting Census block groups…')
  const countJson = await getJson(
    `${TIGER_BG_LAYER}?${tigerParams(bbox, { returnCountOnly: 'true' })}`,
    signal,
  )
  const total: number = countJson.count
  if (!Number.isFinite(total) || total <= 0) throw new Error('no block groups returned')
  if (total > 150000) throw new Error('too many block groups')

  const offsets: number[] = []
  for (let o = 0; o < total; o += PAGE) offsets.push(o)
  const cells: PopCell[] = []
  let done = 0
  let next = 0
  const worker = async () => {
    while (next < offsets.length) {
      const offset = offsets[next++]
      const qs = tigerParams(bbox, {
        outFields: 'POP100,CENTLAT,CENTLON',
        returnGeometry: 'false',
        orderByFields: 'OBJECTID',
        resultOffset: String(offset),
        resultRecordCount: String(PAGE),
      })
      const j = await getJson(`${TIGER_BG_LAYER}?${qs}`, signal)
      for (const f of j.features ?? []) {
        const a = f.attributes
        const lat = parseFloat(a.CENTLAT)
        const lng = parseFloat(a.CENTLON)
        const pop = Number(a.POP100)
        if (Number.isFinite(lat) && Number.isFinite(lng) && pop > 0) cells.push({ lat, lng, pop })
      }
      done += 1
      onProgress?.(`Loading Census block groups… ${Math.min(100, Math.round((done / offsets.length) * 100))}%`)
    }
  }
  await Promise.all([worker(), worker(), worker()])

  const inside = cells.filter((c) => haversineKm(center, c) <= radiusKm)
  if (inside.length < 3) throw new Error('insufficient coverage')
  return { cells: inside, source: 'census2020', note: `${inside.length.toLocaleString()} block groups (Census 2020)` }
}

// ───────────────────────────── fallback density model ─────────────────────────────
// [name, lat, lng, metro population in millions (approximate)]
const METROS: [string, number, number, number][] = [
  ['New York', 40.71, -74.0, 20.1], ['Los Angeles', 34.05, -118.25, 13.2], ['Chicago', 41.88, -87.63, 9.6],
  ['Dallas-Fort Worth', 32.78, -96.8, 7.6], ['Houston', 29.76, -95.37, 7.1], ['Washington DC', 38.9, -77.04, 6.4],
  ['Philadelphia', 39.95, -75.17, 6.2], ['Miami', 25.76, -80.19, 6.1], ['Atlanta', 33.75, -84.39, 6.1],
  ['Boston', 42.36, -71.06, 4.9], ['Phoenix', 33.45, -112.07, 5.0], ['San Francisco', 37.77, -122.42, 4.7],
  ['San Jose', 37.34, -121.89, 2.0], ['Riverside-San Bernardino', 34.0, -117.4, 4.6], ['Detroit', 42.33, -83.05, 4.4],
  ['Seattle', 47.61, -122.33, 4.0], ['Minneapolis', 44.98, -93.27, 3.7], ['San Diego', 32.72, -117.16, 3.3],
  ['Tampa', 27.95, -82.46, 3.2], ['Denver', 39.74, -104.99, 3.0], ['St. Louis', 38.63, -90.2, 2.8],
  ['Baltimore', 39.29, -76.61, 2.8], ['Charlotte', 35.23, -80.84, 2.7], ['Orlando', 28.54, -81.38, 2.7],
  ['San Antonio', 29.42, -98.49, 2.6], ['Portland', 45.52, -122.68, 2.5], ['Sacramento', 38.58, -121.49, 2.4],
  ['Pittsburgh', 40.44, -80.0, 2.4], ['Las Vegas', 36.17, -115.14, 2.3], ['Austin', 30.27, -97.74, 2.3],
  ['Cincinnati', 39.1, -84.51, 2.3], ['Kansas City', 39.1, -94.58, 2.2], ['Columbus', 39.96, -83.0, 2.1],
  ['Indianapolis', 39.77, -86.16, 2.1], ['Cleveland', 41.5, -81.69, 2.1], ['Nashville', 36.16, -86.78, 2.0],
  ['Salt Lake City', 40.76, -111.89, 1.3], ['Memphis', 35.15, -90.05, 1.3], ['New Orleans', 29.95, -90.07, 1.3],
  ['Oklahoma City', 35.47, -97.52, 1.4], ['Louisville', 38.25, -85.76, 1.3], ['Richmond', 37.54, -77.43, 1.3],
  ['Raleigh', 35.78, -78.64, 1.4], ['Buffalo', 42.89, -78.88, 1.1], ['Hartford', 41.76, -72.67, 1.2],
  ['Providence', 41.82, -71.41, 1.7], ['Jacksonville', 30.33, -81.66, 1.6], ['Milwaukee', 43.04, -87.91, 1.6],
  ['Birmingham', 33.52, -86.8, 1.1], ['Albuquerque', 35.08, -106.65, 0.9], ['Tucson', 32.22, -110.97, 1.0],
]

function ruralDensity(lng: number): number {
  if (lng > -95) return 35
  if (lng > -104) return 8
  return 4
}

export function estimatePopulation(center: LatLng, radiusKm: number): PopulationResult {
  const step = 5 // km
  const dLat = step / 111
  const cells: PopCell[] = []
  const nLat = Math.ceil(radiusKm / step)
  for (let i = -nLat; i <= nLat; i++) {
    const lat = center.lat + i * dLat
    const dLng = step / (111.32 * Math.cos((lat * Math.PI) / 180))
    const nLng = Math.ceil(radiusKm / step)
    for (let j = -nLng; j <= nLng; j++) {
      const p = { lat, lng: center.lng + j * dLng }
      if (haversineKm(center, p) > radiusKm) continue
      let density = ruralDensity(p.lng)
      for (const [, mlat, mlng, popM] of METROS) {
        const d = haversineKm(p, { lat: mlat, lng: mlng })
        if (d > 250) continue
        const s = 10 + 8 * Math.sqrt(popM) // e-folding length (km)
        density += (popM * 1e6) / (2 * Math.PI * s * s) * Math.exp(-d / s)
      }
      cells.push({ ...p, pop: density * step * step })
    }
  }
  return { cells, source: 'estimate', note: 'Rough metro-area density model (Census service unreachable)' }
}

export async function loadPopulation(
  center: LatLng,
  radiusKm: number,
  onProgress?: (msg: string) => void,
  signal?: AbortSignal,
): Promise<PopulationResult> {
  try {
    return await fetchCensusBlockGroups(center, radiusKm, onProgress, signal)
  } catch (e) {
    if (signal?.aborted) throw e
    console.warn('Census TIGERweb unavailable, using estimated population:', e)
    onProgress?.('Census service unreachable — using estimated population')
    return estimatePopulation(center, radiusKm)
  }
}

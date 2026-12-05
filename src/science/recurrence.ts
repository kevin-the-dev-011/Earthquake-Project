/**
 * Gutenberg-Richter recurrence from the live USGS ComCat catalogue (FDSN event service, CSV).
 *   log10 N(>=M) = a - b M      b: Aki (1965) maximum likelihood with Utsu binning correction
 * Magnitudes are rounded to 0.1 first (the Aki/Utsu formula assumes binned data).
 */
import { type LatLng, haversineKm } from './geo.ts'

export interface CatalogEvent { time: number; lat: number; lng: number; mag: number }

const FDSN = 'https://earthquake.usgs.gov/fdsnws/event/1/query'
const LIMIT = 20000

function parseCsv(text: string): CatalogEvent[] {
  const lines = text.trim().split('\n')
  if (lines.length < 2) return []
  const head = lines[0].split(',')
  const it = head.indexOf('time'), ila = head.indexOf('latitude'), iln = head.indexOf('longitude'), im = head.indexOf('mag')
  const out: CatalogEvent[] = []
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].split(',')
    const mag = parseFloat(c[im])
    const time = Date.parse(c[it])
    if (Number.isFinite(mag) && Number.isFinite(time)) out.push({ time, lat: parseFloat(c[ila]), lng: parseFloat(c[iln]), mag })
  }
  return out
}

async function fetchText(url: string, signal?: AbortSignal): Promise<string> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 45000)
  signal?.addEventListener('abort', () => ctrl.abort())
  try {
    const r = await fetch(url, { signal: ctrl.signal })
    if (!r.ok) throw new Error(`USGS HTTP ${r.status}`)
    return await r.text()
  } finally { clearTimeout(t) }
}

/** Fetch events in [start, end), splitting the window in half whenever the 20,000-event service limit is hit. */
export async function fetchCatalog(
  center: LatLng, radiusKm: number, minMag: number, startMs: number, endMs: number,
  signal?: AbortSignal, depth = 0,
): Promise<CatalogEvent[]> {
  const q = new URLSearchParams({
    format: 'csv', eventtype: 'earthquake', orderby: 'time-asc', limit: String(LIMIT),
    latitude: String(center.lat), longitude: String(center.lng), maxradiuskm: String(radiusKm),
    minmagnitude: String(minMag), starttime: new Date(startMs).toISOString(), endtime: new Date(endMs).toISOString(),
  })
  const ev = parseCsv(await fetchText(`${FDSN}?${q}`, signal))
  if (ev.length >= LIMIT && depth < 6) {
    const mid = Math.floor((startMs + endMs) / 2)
    const a = await fetchCatalog(center, radiusKm, minMag, startMs, mid, signal, depth + 1)
    const b = await fetchCatalog(center, radiusKm, minMag, mid, endMs, signal, depth + 1)
    return a.concat(b)
  }
  return ev
}

// ── Gardner & Knopoff (1974), Uhrhammer-style window fits widely used in practice ──
const gkDistKm = (m: number) => 10 ** (0.1238 * m + 0.983)
const gkDays = (m: number) => (m >= 6.5 ? 10 ** (0.032 * m + 2.7389) : 10 ** (0.5409 * m - 0.547))

/** Remove aftershocks/foreshocks: events within the window of a larger event. Input need not be sorted. */
export function decluster(ev: CatalogEvent[]): CatalogEvent[] {
  const sorted = [...ev].sort((a, b) => b.mag - a.mag)
  const removed = new Set<CatalogEvent>()
  const byTime = [...ev].sort((a, b) => a.time - b.time)
  for (const main of sorted) {
    if (removed.has(main)) continue
    const dMs = gkDays(main.mag) * 86400000
    const dKm = gkDistKm(main.mag)
    for (const e of byTime) {
      if (e === main || e.mag >= main.mag || removed.has(e)) continue
      if (Math.abs(e.time - main.time) <= dMs && haversineKm(main, e) <= dKm) removed.add(e)
    }
  }
  return ev.filter((e) => !removed.has(e))
}

export interface RecurrenceResult {
  n: number; years: number; mc: number; b: number; bErr: number; a: number
  rateAtLeast: (m: number) => number // events / yr
  returnPeriodYears: (m: number) => number
  probability: (m: number, years: number) => number // Poisson
  declustered: boolean
  lowCount: boolean
  extrapolated: (m: number) => boolean
  maxObserved: number
}

export const roundMag = (m: number) => Math.round(m * 10) / 10

/** Aki-Utsu MLE. Events with mag < mc are ignored. `years` is the real observation span. */
export function fitGR(ev: CatalogEvent[], mc: number, years: number, declustered = false): RecurrenceResult | null {
  const mags = ev.map((e) => roundMag(e.mag)).filter((m) => m >= mc - 1e-9)
  const n = mags.length
  if (n < 2 || years <= 0) return null
  const mean = mags.reduce((s, m) => s + m, 0) / n
  const dm = 0.1
  const denom = mean - (mc - dm / 2)
  if (denom <= 0) return null
  const b = Math.LOG10E / denom
  const bErr = b / Math.sqrt(n)
  const rate = (m: number) => (n / years) * 10 ** (-b * (m - mc))
  const maxObserved = Math.max(...mags)
  return {
    n, years, mc, b, bErr, a: Math.log10(n / years) + b * mc,
    rateAtLeast: rate,
    returnPeriodYears: (m) => 1 / rate(m),
    probability: (m, t) => 1 - Math.exp(-rate(m) * t),
    declustered, lowCount: n < 50,
    extrapolated: (m) => m > maxObserved + 0.5,
    maxObserved,
  }
}

/** Maximum-curvature estimate of completeness (+0.2 correction, Woessner & Wiemer 2005). */
export function completenessMag(ev: CatalogEvent[], floor = 1): number {
  const bins = new Map<number, number>()
  for (const e of ev) { const m = roundMag(e.mag); bins.set(m, (bins.get(m) ?? 0) + 1) }
  let best = floor, cnt = -1
  for (const [m, c] of bins) if (m >= floor && c > cnt) { best = m; cnt = c }
  return roundMag(best + 0.2)
}

export async function analyseRecurrence(
  center: LatLng, radiusKm: number, years = 50, signal?: AbortSignal, onProgress?: (m: string) => void,
  fetcher: typeof fetchCatalog = fetchCatalog, now = Date.now(),
): Promise<RecurrenceResult & { catalogueN: number }> {
  onProgress?.('Querying USGS ComCat…')
  const start = now - years * 365.25 * 86400000
  const all = await fetcher(center, radiusKm, 1.0, start, now, signal)
  if (all.length < 20) throw new Error('Too few events in this area to fit a recurrence relation')
  const mc = Math.max(completenessMag(all), 2.0)
  const clean = decluster(all.filter((e) => roundMag(e.mag) >= mc - 1e-9))
  const fit = fitGR(clean, mc, years, true)
  if (!fit) throw new Error('Could not fit Gutenberg-Richter relation')
  return { ...fit, catalogueN: all.length }
}

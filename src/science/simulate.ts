/** Orchestration: epicentre -> shaking field -> exposure by MMI -> PAGER losses. */
import { type LatLng, haversineKm, localOffsetKm } from './geo.ts'
import { makeRupture, pgaAtOffset, pgaAtSite, type Quake, type RuptureModel } from './gmpe.ts'
import { mmiFromPGA } from './gmice.ts'
import { getVs30 } from './vs30.ts'
import {
  type Exposure, type TimeOfDay, emptyExposure, pagerBin, pagerLosses, lossRange, alertLevel,
  FATALITY_ALERT_THRESHOLDS, ECONOMIC_ALERT_THRESHOLDS, PAGER_US, timeOfDayFactor,
  INJURY_TO_DEATH_RATIO, injuryG, fatalityRate, economicLossRate, GDP_PER_CAPITA_USD,
} from './loss.ts'
import { type PopulationResult, loadPopulation } from './population.ts'

export const MAX_FETCH_RADIUS_KM = 250

export interface SimInput extends Quake { timeOfDay: TimeOfDay }

export function mmiAt(rup: RuptureModel, site: LatLng, vs30 = getVs30(site.lat, site.lng)) {
  const m = pgaAtSite(rup, site, vs30)
  return { mmi: mmiFromPGA(m.pga, rup.quake.magnitude, m.rrupKm), ...m }
}

/** Distance (km) from the epicentre at which median MMI drops below `level`. Scans east (strike-averaged => ~isotropic). */
export function radiusForMmi(rup: RuptureModel, level: number, maxKm = 800): number {
  const vs30 = getVs30(rup.quake.lat, rup.quake.lng)
  const f = (d: number) => {
    const m = pgaAtOffset(rup, d, 0, vs30)
    return mmiFromPGA(m.pga, rup.quake.magnitude, m.rrupKm)
  }
  if (f(0) < level) return 0
  let lo = 0, hi = maxKm
  if (f(hi) >= level) return hi
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (f(mid) >= level) lo = mid; else hi = mid
  }
  return lo
}

export interface Range { low: number; high: number }
export interface SimResult {
  input: SimInput
  rupture: { lengthKm: number; widthKm: number; region: string }
  epicenter: { pgaG: number; mmi: number; vs30: number }
  radiiKm: Record<5 | 6 | 7 | 8 | 9, number>
  fetchRadiusKm: number
  truncated: boolean
  populationSource: PopulationResult['source']
  populationNote?: string
  exposure: Exposure
  totalExposed: number // people at MMI >= V
  totalPopulation: number
  deaths: number; deathsRange: Range
  injuries: number; injuriesRange: Range
  economicUsd: number; economicRange: Range
  fatalityAlert: ReturnType<typeof alertLevel>
  economicAlert: ReturnType<typeof alertLevel>
  gdpPerCapita: number
  warnings: string[]
}

export function computeFromPopulation(input: SimInput, pop: PopulationResult, truncated: boolean): SimResult {
  const rup = makeRupture(input)
  const exposure = emptyExposure()
  let total = 0
  for (const c of pop.cells) {
    total += c.pop
    const m = mmiAt(rup, c)
    const b = pagerBin(m.mmi)
    if (b) exposure[b] += c.pop
  }
  const raw = pagerLosses(exposure)
  const tod = timeOfDayFactor(input.timeOfDay)
  const deaths = raw.deaths * tod
  const injuries = deaths * INJURY_TO_DEATH_RATIO
  const economicUsd = raw.economicUsd
  const vs = getVs30(input.lat, input.lng)
  const ep = pgaAtOffset(rup, 0, 0, vs)
  const radiiKm = { 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 } as SimResult['radiiKm']
  for (const k of [5, 6, 7, 8, 9] as const) radiiKm[k] = radiusForMmi(rup, k - 0.5)
  const warnings: string[] = []
  if (input.magnitude < 3 || input.magnitude > 8.5) warnings.push('Magnitude is outside the range (≈3–8.5) where the ground-motion and PAGER models are calibrated.')
  if (input.depthKm > 25) warnings.push('Deep hypocentre: the ground-motion models are calibrated for shallow crustal earthquakes; results are indicative only.')
  if (pop.source === 'estimate') warnings.push('Census data were unreachable: population is a rough density estimate, so losses are low-confidence.')
  if (truncated) warnings.push(`Population only counted within ${MAX_FETCH_RADIUS_KM} km of the epicentre; farther exposure is omitted (small effect).`)
  if (input.lat < 24 || input.lat > 50 || input.lng < -125 || input.lng > -66)
    warnings.push('Epicentre is outside the contiguous US: Census population and US PAGER parameters do not apply.')
  const G = PAGER_US.fatality.G
  return {
    input,
    rupture: { lengthKm: rup.lengthKm, widthKm: rup.widthKm, region: rup.region === 'WUS' ? 'Western US (active crust, BSSA14)' : 'Central/Eastern US (stable crust, AB06′)' },
    epicenter: { pgaG: ep.pga, mmi: mmiFromPGA(ep.pga, input.magnitude, ep.rrupKm), vs30: vs },
    radiiKm,
    fetchRadiusKm: 0,
    truncated,
    populationSource: pop.source,
    populationNote: pop.note,
    exposure,
    totalExposed: ([5, 6, 7, 8, 9] as const).reduce((s, b) => s + exposure[b], 0),
    totalPopulation: total,
    deaths, deathsRange: lossRange(deaths, G),
    injuries, injuriesRange: lossRange(injuries, injuryG()),
    economicUsd, economicRange: lossRange(economicUsd, PAGER_US.economic.G),
    fatalityAlert: alertLevel(deaths, FATALITY_ALERT_THRESHOLDS),
    economicAlert: alertLevel(economicUsd, ECONOMIC_ALERT_THRESHOLDS),
    gdpPerCapita: GDP_PER_CAPITA_USD,
    warnings,
  }
}

export async function simulate(
  input: SimInput,
  onProgress?: (m: string) => void,
  signal?: AbortSignal,
  loader: typeof loadPopulation = loadPopulation,
): Promise<SimResult> {
  const rup = makeRupture(input)
  const r45 = radiusForMmi(rup, 4.5)
  const fetchR = Math.max(20, Math.min(MAX_FETCH_RADIUS_KM, r45 * 1.05))
  const truncated = r45 > MAX_FETCH_RADIUS_KM
  const pop = await loader(input, fetchR, onProgress, signal)
  const res = computeFromPopulation(input, pop, truncated)
  res.fetchRadiusKm = fetchR
  return res
}

export { fatalityRate, economicLossRate, haversineKm, localOffsetKm }

/**
 * Generic mean damage ratio (fraction of replacement value) vs MMI for engineered facilities.
 * Order-of-magnitude values in the spirit of ATC-13 / Hazus mean damage factors; NOT facility-specific
 * (no structural data are used), so treat as indicative only.
 */
const DAMAGE_RATIO_BY_MMI: [number, number][] = [[5, 0], [6, 0.005], [7, 0.03], [8, 0.10], [9, 0.25], [10, 0.45]]
export function damageRatioAt(mmi: number): number {
  const t = DAMAGE_RATIO_BY_MMI
  if (mmi <= t[0][0]) return 0
  if (mmi >= t[t.length - 1][0]) return t[t.length - 1][1]
  for (let i = 0; i < t.length - 1; i++) {
    const [m0, d0] = t[i], [m1, d1] = t[i + 1]
    if (mmi <= m1) return d0 + ((mmi - m0) / (m1 - m0)) * (d1 - d0)
  }
  return 0
}

/** Site impact: shaking at the site -> MMI -> generic damage ratio; casualties = occupants x PAGER fatality rate. */
export function siteImpact(
  rup: RuptureModel, site: LatLng & { replacementValue: number; personnel: number }, tod: TimeOfDay,
) {
  const m = mmiAt(rup, site)
  const ratio = damageRatioAt(m.mmi)
  const b = pagerBin(m.mmi)
  const rate = b ? fatalityRate(b) * timeOfDayFactor(tod) : 0
  return {
    mmi: m.mmi, pga: m.pga, distKm: haversineKm(rup.quake, site),
    damageRatio: ratio, lossUsd: ratio * site.replacementValue * 1e9, casualties: site.personnel * rate,
  }
}

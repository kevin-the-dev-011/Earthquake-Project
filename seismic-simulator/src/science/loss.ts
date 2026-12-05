/**
 * Empirical loss model of the USGS PAGER system (Jaiswal & Wald, 2010; Jaiswal & Wald, 2013).
 *
 *   loss_rate(MMI) = Phi( ln(MMI / theta) / beta )
 *
 * US parameters, taken from usgs/pager  losspager/data/fatality.xml and economy.xml (verified, status "InGroup"):
 *   fatality:  theta = 46.155474, beta = 0.434135, G (ln-sigma of the loss estimate) = 1.0
 *   economic:  theta = 11.505500, beta = 0.150000, alpha = 15.1105, G = 1.536150
 *
 * Exactly as PAGER does it (losspager/models/emploss.py):
 *   - population is binned by integer MMI; only bins V-IX are modelled and MMI X is folded into IX
 *   - economic loss  = sum( population * GDP-per-capita * alpha * loss_rate )
 *   - the loss estimate is lognormal about the expected value with ln-sigma G
 */

export const PAGER_US = {
  fatality: { theta: 46.155474, beta: 0.434135, G: 1.0 },
  economic: { theta: 11.5055, beta: 0.15, alpha: 15.1105, G: 1.53615 },
} as const

/** US GDP per capita, current US$, World Bank series NY.GDP.PCAP.CD, 2025 (the latest full year available). */
export const GDP_PER_CAPITA_USD = 90026.52
export const GDP_YEAR = 2025

// Numerical Recipes erfcc: fractional error < 1.2e-7 everywhere (important for the far tails used here).
export function erfc(x: number): number {
  const z = Math.abs(x)
  const t = 1 / (1 + 0.5 * z)
  const r =
    t *
    Math.exp(
      -z * z - 1.26551223 +
        t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 +
        t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    )
  return x >= 0 ? r : 2 - r
}

export const phi = (x: number) => 0.5 * erfc(-x / Math.SQRT2)

export function lossRate(mmi: number, theta: number, beta: number): number {
  const m = Math.max(mmi, 1)
  return phi(Math.log(m / theta) / beta)
}
export const fatalityRate = (mmi: number) => lossRate(mmi, PAGER_US.fatality.theta, PAGER_US.fatality.beta)
export const economicLossRate = (mmi: number) => lossRate(mmi, PAGER_US.economic.theta, PAGER_US.economic.beta)

/** PAGER MMI bin: 0 = not modelled (< V), otherwise 5..9 (X is folded into IX). */
export function pagerBin(mmi: number): 0 | 5 | 6 | 7 | 8 | 9 {
  if (mmi < 4.5) return 0
  return Math.min(9, Math.round(mmi)) as 5 | 6 | 7 | 8 | 9
}

export type Exposure = Record<5 | 6 | 7 | 8 | 9, number>
export const emptyExposure = (): Exposure => ({ 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 })

export function pagerLosses(exposure: Exposure, gdpPerCapita = GDP_PER_CAPITA_USD) {
  let deaths = 0, economicUsd = 0
  for (const b of [5, 6, 7, 8, 9] as const) {
    deaths += exposure[b] * fatalityRate(b)
    economicUsd += exposure[b] * gdpPerCapita * PAGER_US.economic.alpha * economicLossRate(b)
  }
  return { deaths, economicUsd }
}

// ───────────── uncertainty (lognormal about the expected value, ln-sigma = G, as in PAGER probs.py) ─────────────
export const Z90 = 1.2815515655446004 // P10 / P90

export function lossRange(expected: number, G: number) {
  const e = Math.max(expected, 0) + 1e-5
  return { low: e * Math.exp(-Z90 * G), high: e * Math.exp(Z90 * G) }
}

/** Probability that loss falls in [a, b) given the expected value and G (PAGER calcEmpiricalProbFromRange). */
export function probInRange(expected: number, G: number, a: number, b: number): number {
  const e = Math.max(expected, 0) + 1e-5
  const hi = Number.isFinite(b) ? phi((Math.log(b + 1e-5) - Math.log(e)) / G) : 1
  const lo = a <= 0 ? 0 : phi((Math.log(a + 1e-5) - Math.log(e)) / G)
  return Math.max(0, hi - lo)
}

export type AlertLevel = 'green' | 'yellow' | 'orange' | 'red'
/** PAGER levels: thresholds 1 / 100 / 1000 deaths, and $1M / $100M / $1B. */
export function alertLevel(value: number, thresholds: readonly [number, number, number]): AlertLevel {
  if (value < thresholds[0]) return 'green'
  if (value < thresholds[1]) return 'yellow'
  if (value < thresholds[2]) return 'orange'
  return 'red'
}
export const FATALITY_ALERT_THRESHOLDS = [1, 100, 1000] as const
export const ECONOMIC_ALERT_THRESHOLDS = [1e6, 1e8, 1e9] as const

// ───────────── generalisations (not part of PAGER) ─────────────

/**
 * Time of day. PAGER is calibrated on earthquakes at all hours and has no time-of-day input, so this is a
 * transparent generalisation: deaths are scaled by the share of people inside buildings at that hour relative
 * to the 24-hour average (about 0.82). Effect is deliberately modest (about -20 % to +16 %).
 */
export type TimeOfDay = '2am' | '2pm' | '5pm'
export const INDOOR_SHARE: Record<TimeOfDay, number> = { '2am': 0.95, '2pm': 0.8, '5pm': 0.65 }
export const INDOOR_SHARE_24H_MEAN = 0.82
export const TIME_OF_DAY_LABELS: Record<TimeOfDay, string> = {
  '2am': '2:00 AM — Night',
  '2pm': '2:00 PM — Afternoon',
  '5pm': '5:00 PM — Evening rush',
}
export const timeOfDayFactor = (t: TimeOfDay) => INDOOR_SHARE[t] / INDOOR_SHARE_24H_MEAN

/**
 * Injuries. PAGER has no injury model. Ratio of injured to dead of 20-60 is the range in the project's own
 * Losses.py notes (Northridge ~158, Loma Prieta ~59 are outliers on the high side); the geometric mean is ~35.
 * The ln-sigma of the ratio is taken as 0.7 and combined with the fatality G in quadrature.
 */
export const INJURY_TO_DEATH_RATIO = 35
export const INJURY_RATIO_LN_SIGMA = 0.7
export const injuryG = () => Math.hypot(PAGER_US.fatality.G, INJURY_RATIO_LN_SIGMA)

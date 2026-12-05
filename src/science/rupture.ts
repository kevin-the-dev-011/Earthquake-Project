/**
 * Empirical rupture scaling after Wells & Coppersmith (1994), Bull. Seismol. Soc. Am. 84, 974-1002.
 *
 *   M = a + b * log10(SRL)        (SRL = surface rupture length, km)      [Table 2A]
 *   log10(RW) = c + d * M         (RW  = downdip rupture width, km)       [Table 2A]
 *
 * The coefficients below for SRL are the same as in the user's notebook cell.
 */

export type SlipStyle = 'all' | 'strike-slip' | 'normal' | 'reverse'

export const WC94_SRL: Record<SlipStyle, readonly [number, number]> = {
  all: [5.08, 1.16],
  'strike-slip': [5.16, 1.12],
  normal: [4.86, 1.32],
  reverse: [5.0, 1.22],
}

/** Rupture width regression, all slip types: log RW = -1.01 + 0.32 M. */
const WC94_RW_ALL = [-1.01, 0.32] as const

/** Map a free-text slip-sense string (e.g. from a fault database) to a regression class. */
export function slipStyleFrom(text: string | null | undefined): SlipStyle {
  const s = (text ?? '').toLowerCase()
  if (s.includes('reverse') || s.includes('thrust')) return 'reverse'
  if (s.includes('normal')) return 'normal'
  if (s.includes('strike') || s.includes('dextral') || s.includes('sinistral') || s.includes('lateral'))
    return 'strike-slip'
  return 'all'
}

/** Mean magnitude for a rupture of length lengthKm. Returns null for non-positive lengths. */
export function magnitudeForLength(lengthKm: number, style: SlipStyle = 'all'): number | null {
  if (!(lengthKm > 0)) return null
  const [a, b] = WC94_SRL[style]
  return a + b * Math.log10(lengthKm)
}

/** Expected surface rupture length (km) for magnitude M. Capped at 1000 km (regression is crustal). */
export function expectedRuptureLengthKm(magnitude: number, style: SlipStyle = 'all'): number {
  const [a, b] = WC94_SRL[style]
  return Math.min(10 ** ((magnitude - a) / b), 1000)
}

/** Expected downdip rupture width (km), capped at 30 km. */
export function expectedRuptureWidthKm(magnitude: number): number {
  return Math.min(10 ** (WC94_RW_ALL[0] + WC94_RW_ALL[1] * magnitude), 30)
}

/** Rupture propagation speed (km/s) used for the rupture-duration estimate (~0.8 x shear-wave speed). */
export const RUPTURE_SPEED_KM_S = 2.7

export function ruptureDurationSec(magnitude: number): number {
  return Math.max(1, expectedRuptureLengthKm(magnitude) / RUPTURE_SPEED_KM_S)
}

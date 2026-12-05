/**
 * Ground-motion-to-intensity conversion: Worden, Gerstenberger, Rhoades & Wald (2012),
 * "Probabilistic relationships between ground-motion parameters and Modified Mercalli Intensity in California",
 * Bull. Seismol. Soc. Am. 102(1), 204-221.  Coefficients are those used by USGS ShakeMap (shakelib/gmice/wgrw12.py),
 * PGA row, including the magnitude / distance residual terms ShakeMap applies when both are known.
 *
 * Uses PGA only (ShakeMap also blends in PGV and spectral accelerations), so values can differ by ~0.3-0.5 MMI units.
 */
export function mmiFromPGA(pgaG: number, magnitude: number, rrupKm: number): number {
  if (!(pgaG > 0)) return 1
  const lamps = Math.log10(981.0 * pgaG) // log10 PGA in cm/s^2 (ShakeMap uses 981)
  const C1 = 1.78, C2 = 1.55, C3 = -1.6, C4 = 3.7, C5 = -0.91, C6 = 1.02, C7 = -0.17, T1 = 1.57
  const C1b = 1.71, C2b = 2.08, T1b = 0.14
  let mmi: number
  if (lamps < T1b) mmi = C1b + C2b * lamps
  else if (lamps < T1) mmi = C1 + C2 * lamps
  else mmi = C3 + C4 * lamps
  const ldd = Math.log10(Math.min(Math.max(rrupKm, 10), 300))
  const lmm = Math.min(Math.max(magnitude, 3.0), 7.3)
  mmi += C5 + C6 * ldd + C7 * lmm
  return Math.min(Math.max(mmi, 1), 10)
}

const MMI_WORDS = ['', 'Not felt', 'Weak', 'Weak', 'Light', 'Moderate', 'Strong', 'Very strong', 'Severe', 'Violent', 'Extreme']

export function mmiLabel(mmi: number): string {
  return MMI_WORDS[Math.min(10, Math.max(1, Math.round(mmi)))]
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
export function mmiRoman(mmi: number): string {
  return ROMAN[Math.min(10, Math.max(1, Math.round(mmi)))]
}

/**
 * Ground-motion prediction (median PGA, in g).
 *
 *  - Western / active crust : Boore, Stewart, Seyhan & Atkinson (2014), "BSSA14", Earthquake Spectra 30(3)
 *                              (NGA-West2). Distance metric: Joyner-Boore distance Rjb.
 *  - Central & eastern US    : Atkinson & Boore (2006) with the Atkinson & Boore (2011) magnitude-dependent
 *                              stress-drop modification ("AB06'"). Distance metric: closest distance to rupture Rrup.
 *
 * Coefficients are the PGA rows of the OpenQuake hazardlib implementations (gem/oq-engine,
 * gsim/boore_2014.py and gsim/atkinson_boore_2006.py). tests/ cross-checks this file against OpenQuake itself.
 *
 * Rupture geometry: the epicentre is the centre of a vertical line-source rupture whose length / width come from
 * Wells & Coppersmith (1994). Strike is unknown, so ln(PGA) is averaged over six strike directions.
 */

import { type LatLng, localOffsetKm } from './geo.ts'
import { expectedRuptureLengthKm, expectedRuptureWidthKm } from './rupture.ts'

export type Region = 'WUS' | 'CEUS'
export type Mechanism = 'U' | 'SS' | 'NS' | 'RS'

const LN10 = Math.LN10
const G_CMS2 = 9.80665 // m/s^2 ; model works in cm/s^2 -> g via *0.01/9.80665

/** Coarse tectonic-region split: west of ~104.5 W is treated as active crust (WUS), east as stable continent. */
export function regionOf(lat: number, lng: number): Region {
  void lat
  return lng <= -104.5 ? 'WUS' : 'CEUS'
}

// ───────────────────────────── BSSA14 (PGA, global attenuation) ─────────────────────────────
const BSSA = {
  e0: 0.4473, e1: 0.4856, e2: 0.2459, e3: 0.4539,
  e4: 1.431, e5: 0.05053, e6: -0.1662, Mh: 5.5,
  c1: -1.134, c2: 0.1917, c3: -0.008088, h: 4.5,
  clin: -0.6, Vc: 1500, Vref: 760,
  f1: 0.0, f3: 0.1, f4: -0.15, f5: -0.00701,
  Mref: 4.5, Rref: 1.0,
}

export function bssa14PGA(M: number, rjb: number, vs30: number, mech: Mechanism = 'U'): number {
  const dm = M - BSSA.Mh
  const mechTerm = mech === 'SS' ? BSSA.e1 : mech === 'NS' ? BSSA.e2 : mech === 'RS' ? BSSA.e3 : BSSA.e0
  const FE = mechTerm + (M <= BSSA.Mh ? BSSA.e4 * dm + BSSA.e5 * dm * dm : BSSA.e6 * dm)
  const R = Math.sqrt(rjb * rjb + BSSA.h * BSSA.h)
  const FP = (BSSA.c1 + BSSA.c2 * (M - BSSA.Mref)) * Math.log(R / BSSA.Rref) + BSSA.c3 * (R - BSSA.Rref)
  const pgaRock = Math.exp(FE + FP)
  const Flin = BSSA.clin * Math.log(Math.min(vs30, BSSA.Vc) / BSSA.Vref)
  const f2 =
    BSSA.f4 * (Math.exp(BSSA.f5 * (Math.min(vs30, 760) - 360)) - Math.exp(BSSA.f5 * (760 - 360)))
  const Fnl = BSSA.f1 + f2 * Math.log((pgaRock + BSSA.f3) / BSSA.f3)
  return Math.exp(FE + FP + Flin + Fnl)
}

// ─────────────────────── AB06 with A&B (2011) stress-drop modification (PGA) ───────────────────────
const AB_BC = {
  c1: 5.233e-1, c2: 9.686e-1, c3: -6.196e-2, c4: -2.439, c5: 1.465e-1,
  c6: -2.335, c7: 1.912e-1, c8: -8.695e-2, c9: -8.285e-2, c10: -6.304e-4,
}
const AB_STRESS = { delta: 0.15, M1: 0.5, Mh: 5.5 }
const AB_SOIL = { blin: -0.36, b1: -0.64, b2: -0.14 }
const AB_R0 = 10, AB_R1 = 70, AB_R2 = 140

function abScaleFactor(M: number): number {
  const stress = 10 ** (3.45 - 0.2 * M)
  const cap = 10 ** (3.45 - 0.2 * 5.0)
  return Math.log10(Math.min(stress, cap) / 140.0) / Math.log10(2.0)
}

/** BC-boundary (Vs30 = 760 m/s) mean in log10(cm/s^2). */
function abMeanLog10BC(M: number, rrup: number): number {
  const R = Math.max(rrup, 1)
  const f0 = Math.max(Math.log10(AB_R0 / R), 0)
  const f1 = Math.min(Math.log10(R), Math.log10(AB_R1))
  const f2 = Math.max(Math.log10(R / AB_R2), 0)
  const clipped = Math.max(M - AB_STRESS.M1, 0)
  const sda =
    abScaleFactor(M) *
    Math.min(0.05 + (AB_STRESS.delta * clipped) / (AB_STRESS.Mh - AB_STRESS.M1), AB_STRESS.delta + 0.05)
  const c = AB_BC
  return (
    c.c1 + c.c2 * M + c.c3 * M * M + (c.c4 + c.c5 * M) * f1 + (c.c6 + c.c7 * M) * f2 +
    (c.c8 + c.c9 * M) * f0 + c.c10 * R + sda
  )
}

function abNonlinearSlope(vs30: number): number {
  const V1 = 180, V2 = 300, Vref = 760
  if (vs30 <= V1) return AB_SOIL.b1
  if (vs30 <= V2) return ((AB_SOIL.b1 - AB_SOIL.b2) * Math.log(vs30 / V2)) / Math.log(V1 / V2) + AB_SOIL.b2
  if (vs30 < Vref) return (AB_SOIL.b2 * Math.log(vs30 / Vref)) / Math.log(V2 / Vref)
  return 0
}

function abNonlinearTerm(pga4nl: number, bnl: number): number {
  const a1 = 0.03, a2 = 0.09, pgaLow = 0.06
  if (pga4nl <= a1) return bnl * Math.log(pgaLow / 0.1)
  if (pga4nl <= a2) {
    const dx = Math.log(a2 / a1)
    const dy = bnl * Math.log(a2 / pgaLow)
    const c = (3 * dy - bnl * dx) / (dx * dx)
    const d = -(2 * dy - bnl * dx) / (dx * dx * dx)
    return (
      bnl * Math.log(pgaLow / 0.1) + c * Math.log(pga4nl / a1) ** 2 + d * Math.log(pga4nl / a1) ** 3
    )
  }
  return bnl * Math.log(pga4nl / 0.1)
}

export function ab06PGA(M: number, rrup: number, vs30: number): number {
  const bc = abMeanLog10BC(M, rrup) // log10 cm/s^2 on BC rock
  const pga4nl = (10 ** bc * 0.01) / G_CMS2 // g, rock
  const sal = (AB_SOIL.blin * Math.log(vs30 / 760)) / LN10
  const sanl = abNonlinearTerm(pga4nl, abNonlinearSlope(vs30)) / LN10
  const mean = bc + sal + sanl
  return Math.exp(mean * LN10 + Math.log(0.01 / G_CMS2))
}

// ───────────────────────────── Finite-source distance + site evaluation ─────────────────────────────

export interface Quake extends LatLng {
  magnitude: number
  depthKm: number
}

export interface RuptureModel {
  lengthKm: number
  widthKm: number
  ztopKm: number
  region: Region
  quake: Quake
  /** unit strike vectors that ln(PGA) is averaged over */
  strikes: { c: number; s: number }[]
}

const N_STRIKES = 6
const AB06_MIN_RRUP_KM = 10
const MAX_PGA_G = 2.0

export function makeRupture(q: Quake): RuptureModel {
  const lengthKm = expectedRuptureLengthKm(q.magnitude)
  const widthKm = expectedRuptureWidthKm(q.magnitude)
  const strikes = Array.from({ length: N_STRIKES }, (_, i) => {
    const a = (i * Math.PI) / N_STRIKES
    return { c: Math.cos(a), s: Math.sin(a) }
  })
  return {
    lengthKm, widthKm,
    ztopKm: Math.max(0, q.depthKm - widthKm / 2),
    region: regionOf(q.lat, q.lng),
    quake: q, strikes,
  }
}

export interface SiteMotion {
  pga: number // g, median
  rrupKm: number // geometric-mean closest distance to rupture
  rjbKm: number // geometric-mean Joyner-Boore distance
}

/** Median PGA at a point offset (dx,dy) km east/north of the epicentre. */
export function pgaAtOffset(rup: RuptureModel, dx: number, dy: number, vs30: number): SiteMotion {
  const half = rup.lengthKm / 2
  const M = rup.quake.magnitude
  let sumLnPga = 0, sumLnRrup = 0, sumLnRjb = 0
  for (const { c, s } of rup.strikes) {
    const along = dx * c + dy * s
    const perp = -dx * s + dy * c
    const beyond = Math.max(Math.abs(along) - half, 0)
    const rjb = Math.hypot(beyond, perp)
    const rrup = Math.hypot(rjb, rup.ztopKm)
    let pga: number
    if (rup.region === 'WUS') {
      // BSSA14 is a shallow-crustal model. For hypocentres deeper than ~25 km (e.g. intraslab events) add a
      // hypocentral-depth term so distance still grows with depth; this is a heuristic, flagged in the UI.
      const deepExtra = Math.max(rup.quake.depthKm - 20, 0)
      pga = bssa14PGA(M, deepExtra > 5 ? Math.hypot(rjb, deepExtra) : rjb, vs30)
    } else {
      // AB06 is calibrated for Rrup >= ~10 km; floor the distance to avoid its near-source singularity
      pga = ab06PGA(M, Math.max(rrup, AB06_MIN_RRUP_KM), vs30)
    }
    sumLnPga += Math.log(Math.min(pga, MAX_PGA_G))
    sumLnRrup += Math.log(Math.max(rrup, 0.1))
    sumLnRjb += Math.log(Math.max(rjb, 0.1))
  }
  const n = rup.strikes.length
  return { pga: Math.exp(sumLnPga / n), rrupKm: Math.exp(sumLnRrup / n), rjbKm: Math.exp(sumLnRjb / n) }
}

export function pgaAtSite(rup: RuptureModel, site: LatLng, vs30: number): SiteMotion {
  const { x, y } = localOffsetKm(rup.quake, site)
  return pgaAtOffset(rup, x, y, vs30)
}

/**
 * Fault lookup. For a target magnitude, find the nearest faults whose mapped length can host that magnitude
 * according to Wells & Coppersmith (1994) surface-rupture-length scaling for that fault's own slip style
 * (rupturing the whole mapped length gives the maximum magnitude).
 *
 * Data: public/data/faults.json (exported from the user's faults_clean.parquet with scripts/export_faults.py):
 *   { "faults": [ [id, name, source, length_km, slip_rate, slip_sense, [[lat,lng],...]] , ...] }
 */
import { type LatLng, localOffsetKm, pointToSegmentKm } from './geo.ts'
import { magnitudeForLength, slipStyleFrom, type SlipStyle } from './rupture.ts'

export interface Fault {
  id: string; name: string; source: string; lengthKm: number; slipRate: number | null
  slipSense: string; style: SlipStyle; coords: [number, number][] // [lat,lng]
}
export interface FaultMatch { fault: Fault; distanceKm: number; maxMagnitude: number }

export function parseFaults(json: any): Fault[] {
  const out: Fault[] = []
  for (const r of json?.faults ?? []) {
    const [id, name, source, len, slip, sense, coords] = r
    if (!(len > 0) || !Array.isArray(coords) || coords.length < 2) continue
    out.push({ id: String(id), name: name || 'Unnamed fault', source: source ?? '', lengthKm: len,
      slipRate: Number.isFinite(slip) ? slip : null, slipSense: sense ?? '', style: slipStyleFrom(sense), coords })
  }
  return out
}

export function distanceToFaultKm(p: LatLng, f: Fault): number {
  let best = Infinity
  const pts = f.coords.map(([lat, lng]) => localOffsetKm(p, { lat, lng }))
  for (let i = 0; i < pts.length - 1; i++)
    best = Math.min(best, pointToSegmentKm(0, 0, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y))
  return best
}

export function maxMagnitudeOf(f: Fault): number | null { return magnitudeForLength(f.lengthKm, f.style) }

export function nearestPlausibleFaults(p: LatLng, magnitude: number, faults: Fault[], n = 5, maxKm = 300): FaultMatch[] {
  const res: FaultMatch[] = []
  for (const f of faults) {
    const mm = maxMagnitudeOf(f)
    if (mm == null || mm < magnitude) continue
    const d = distanceToFaultKm(p, f)
    if (d <= maxKm) res.push({ fault: f, distanceKm: d, maxMagnitude: mm })
  }
  return res.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, n)
}

let cache: Promise<Fault[]> | null = null
export function loadFaults(baseUrl = import.meta.env?.BASE_URL ?? '/'): Promise<Fault[]> {
  cache ??= fetch(`${baseUrl}data/faults.json`).then((r) => { if (!r.ok) throw new Error('no faults.json'); return r.json() }).then(parseFaults)
  return cache
}

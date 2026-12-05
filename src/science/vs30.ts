import { getVs30Grid } from './vs30grid.ts'

/**
 * Generalised Vs30 (time-averaged shear-wave speed in the top 30 m, m/s) for the contiguous US.
 *
 * This is a deliberately coarse, regional lookup (typical values after Wald & Allen, 2007; Wills et al., 2015),
 * NOT a site-specific map. Local soil conditions can differ by a factor of two. Upgrade path: replace this file
 * with a lookup into the USGS global Vs30 grid (Heath et al., 2020).
 */
interface Box { name: string; latMin: number; latMax: number; lngMin: number; lngMax: number; vs30: number }

// first match wins, so specific basins come before the broad physiographic provinces
const BOXES: Box[] = [
  { name: 'Los Angeles basin',       latMin: 33.6, latMax: 34.3, lngMin: -118.9, lngMax: -117.5, vs30: 320 },
  { name: 'San Francisco Bay',       latMin: 37.2, latMax: 38.1, lngMin: -122.6, lngMax: -121.7, vs30: 300 },
  { name: 'Puget Lowland',           latMin: 46.8, latMax: 48.5, lngMin: -123.0, lngMax: -122.0, vs30: 330 },
  { name: 'Willamette Valley',       latMin: 44.0, latMax: 46.0, lngMin: -123.5, lngMax: -122.5, vs30: 330 },
  { name: 'Central Valley (CA)',     latMin: 35.0, latMax: 40.3, lngMin: -122.4, lngMax: -119.0, vs30: 300 },
  { name: 'Mississippi embayment',   latMin: 30.0, latMax: 37.5, lngMin: -92.0,  lngMax: -88.0,  vs30: 270 },
  { name: 'Gulf coastal plain',      latMin: 26.0, latMax: 31.0, lngMin: -98.0,  lngMax: -84.0,  vs30: 280 },
  { name: 'Atlantic coastal plain',  latMin: 26.0, latMax: 40.0, lngMin: -82.0,  lngMax: -74.5,  vs30: 290 },
  { name: 'Cascades',                latMin: 42.0, latMax: 49.0, lngMin: -122.5, lngMax: -120.5, vs30: 700 },
  { name: 'Sierra Nevada',           latMin: 36.0, latMax: 42.0, lngMin: -121.5, lngMax: -118.0, vs30: 650 },
  { name: 'Northern Rockies',        latMin: 37.0, latMax: 49.0, lngMin: -116.0, lngMax: -104.0, vs30: 550 },
  { name: 'Basin and Range',         latMin: 31.0, latMax: 42.0, lngMin: -120.0, lngMax: -109.0, vs30: 420 },
  { name: 'Appalachians',            latMin: 34.0, latMax: 44.5, lngMin: -85.0,  lngMax: -74.0,  vs30: 650 },
  { name: 'New England',             latMin: 41.0, latMax: 47.5, lngMin: -73.5,  lngMax: -66.5,  vs30: 700 },
  { name: 'Great Plains',            latMin: 30.0, latMax: 49.0, lngMin: -104.5, lngMax: -95.0,  vs30: 380 },
  { name: 'Midwest lowlands',        latMin: 36.0, latMax: 49.0, lngMin: -95.0,  lngMax: -80.0,  vs30: 330 },
]
export const VS30_DEFAULT = 400

export function vs30Region(lat: number, lng: number): { name: string; vs30: number } {
  for (const b of BOXES)
    if (lat >= b.latMin && lat <= b.latMax && lng >= b.lngMin && lng <= b.lngMax) return { name: b.name, vs30: b.vs30 }
  return { name: 'Default continental crust', vs30: VS30_DEFAULT }
}

export function getVs30(lat: number, lng: number): number {
  const g = getVs30Grid()
  if (g) {
    const v = g(lat, lng)
    if (v) return v
  }
  return vs30Region(lat, lng).vs30
}

export function nehrpClass(vs30: number): string {
  if (vs30 >= 1500) return 'A — hard rock'
  if (vs30 >= 760) return 'B — rock'
  if (vs30 >= 360) return 'C — very dense soil / soft rock'
  if (vs30 >= 180) return 'D — stiff soil'
  return 'E — soft soil'
}

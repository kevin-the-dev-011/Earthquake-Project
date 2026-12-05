export interface LatLng {
  lat: number
  lng: number
}

const R_EARTH_KM = 6371.0088

export function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = Math.PI / 180
  const dLat = (b.lat - a.lat) * toRad
  const dLng = (b.lng - a.lng) * toRad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLng / 2) ** 2
  return 2 * R_EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/**
 * Local east/north offsets (km) of point p relative to origin (equirectangular).
 * Error is well under 1 % within ~600 km, which is small next to ground-motion uncertainty.
 */
export function localOffsetKm(origin: LatLng, p: LatLng): { x: number; y: number } {
  const toRad = Math.PI / 180
  const latMid = ((origin.lat + p.lat) / 2) * toRad
  const kmPerDegLat = (Math.PI / 180) * R_EARTH_KM
  return {
    x: (p.lng - origin.lng) * kmPerDegLat * Math.cos(latMid),
    y: (p.lat - origin.lat) * kmPerDegLat,
  }
}

/** Bounding box (degrees) that contains a circle of radiusKm around a point. */
export function bboxAround(c: LatLng, radiusKm: number) {
  const dLat = radiusKm / 111.0
  const dLng = radiusKm / (111.32 * Math.cos((c.lat * Math.PI) / 180))
  return { west: c.lng - dLng, east: c.lng + dLng, south: c.lat - dLat, north: c.lat + dLat }
}

/** Distance (km) from point (px,py) to the segment (ax,ay)-(bx,by) in a plane. */
export function pointToSegmentKm(
  px: number, py: number, ax: number, ay: number, bx: number, by: number,
): number {
  const dx = bx - ax
  const dy = by - ay
  const len2 = dx * dx + dy * dy
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

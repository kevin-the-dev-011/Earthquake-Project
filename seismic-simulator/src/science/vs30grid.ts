/**
 * Optional hook for a gridded Vs30 product. Returns null by default so the regional lookup in vs30.ts is used.
 * (Kept as a separate file so a real grid, e.g. the USGS global Vs30 map, can be dropped in without touching the model.)
 */
export type Vs30Lookup = (lat: number, lng: number) => number | null
let lookup: Vs30Lookup | null = null
export const setVs30Grid = (fn: Vs30Lookup | null) => { lookup = fn }
export const getVs30Grid = () => lookup

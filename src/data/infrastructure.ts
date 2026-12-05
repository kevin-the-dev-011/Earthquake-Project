/**
 * Illustrative inventory of well-known government / military / critical sites.
 * Coordinates are approximate. `personnel` and `replacementValue` (US$ billions) are ROUND-NUMBER ESTIMATES for
 * demonstration and are not from an authoritative source; replace with real data before relying on them.
 */
export interface InfrastructureSite {
  id: string
  name: string
  type: "military" | "federal" | "nuclear" | "critical"
  lat: number
  lng: number
  personnel: number
  replacementValue: number  // billions USD
  description: string
}

export const infrastructureData: InfrastructureSite[] = [
  // ── Military ──
  { id: "m01", name: "The Pentagon", type: "military", lat: 38.871, lng: -77.056, personnel: 27000, replacementValue: 35, description: "DoD Headquarters" },
  { id: "m02", name: "Fort Liberty (Bragg), NC", type: "military", lat: 35.138, lng: -78.994, personnel: 54000, replacementValue: 12, description: "Largest US military installation" },
  { id: "m03", name: "Camp Pendleton, CA", type: "military", lat: 33.375, lng: -117.421, personnel: 41000, replacementValue: 9, description: "USMC West Coast base" },
  { id: "m04", name: "Fort Cavazos (Hood), TX", type: "military", lat: 31.137, lng: -97.780, personnel: 45000, replacementValue: 10, description: "Largest armored base in US" },
  { id: "m05", name: "JBLM, WA", type: "military", lat: 47.093, lng: -122.589, personnel: 40000, replacementValue: 8, description: "Joint Base Lewis-McChord" },
  { id: "m06", name: "Fort Moore (Benning), GA", type: "military", lat: 32.376, lng: -84.960, personnel: 38000, replacementValue: 8, description: "Maneuver Center of Excellence" },
  { id: "m07", name: "Fort Campbell, KY/TN", type: "military", lat: 36.660, lng: -87.473, personnel: 35000, replacementValue: 7, description: "101st Airborne Division HQ" },
  { id: "m08", name: "Fort Bliss, TX/NM", type: "military", lat: 31.811, lng: -106.418, personnel: 30000, replacementValue: 6, description: "Air Defense Artillery Center" },
  { id: "m09", name: "Naval Station Norfolk, VA", type: "military", lat: 36.947, lng: -76.318, personnel: 65000, replacementValue: 18, description: "World's largest naval station" },
  { id: "m10", name: "Naval Station San Diego, CA", type: "military", lat: 32.683, lng: -117.137, personnel: 32000, replacementValue: 10, description: "Pacific Fleet HQ" },
  { id: "m11", name: "MCAS Quantico, VA", type: "military", lat: 38.522, lng: -77.352, personnel: 24000, replacementValue: 6, description: "Marine Corps Base" },
  { id: "m12", name: "Camp Lejeune, NC", type: "military", lat: 34.698, lng: -77.340, personnel: 46000, replacementValue: 9, description: "USMC East Coast base" },
  { id: "m13", name: "Eglin AFB, FL", type: "military", lat: 30.474, lng: -86.529, personnel: 20000, replacementValue: 5, description: "USAF Armament Division" },
  { id: "m14", name: "Edwards AFB, CA", type: "military", lat: 34.905, lng: -117.883, personnel: 12000, replacementValue: 8, description: "Air Force Flight Test Center" },
  { id: "m15", name: "Offutt AFB, NE", type: "military", lat: 41.118, lng: -95.912, personnel: 10000, replacementValue: 6, description: "US Strategic Command (USSTRATCOM)" },
  { id: "m16", name: "Cheyenne Mountain, CO", type: "military", lat: 38.744, lng: -104.846, personnel: 1800, replacementValue: 15, description: "NORAD / USNORTHCOM" },
  { id: "m17", name: "Fort Detrick, MD", type: "military", lat: 39.434, lng: -77.437, personnel: 10000, replacementValue: 5, description: "Army Medical Research & biodefense" },
  { id: "m18", name: "Wright-Patterson AFB, OH", type: "military", lat: 39.822, lng: -84.048, personnel: 30000, replacementValue: 9, description: "USAF Research Laboratory" },
  { id: "m19", name: "Kirtland AFB, NM", type: "military", lat: 35.050, lng: -106.608, personnel: 22000, replacementValue: 8, description: "Nuclear weapons storage / AFNWC" },
  { id: "m20", name: "Naval Air Station Fallon, NV", type: "military", lat: 39.417, lng: -118.701, personnel: 4000, replacementValue: 4, description: "Top Gun training facility" },
  // ── Federal ──
  { id: "f01", name: "NSA HQ, Fort Meade, MD", type: "federal", lat: 39.108, lng: -76.771, personnel: 35000, replacementValue: 20, description: "National Security Agency" },
  { id: "f02", name: "CIA HQ, Langley, VA", type: "federal", lat: 38.951, lng: -77.146, personnel: 20000, replacementValue: 8, description: "Central Intelligence Agency" },
  { id: "f03", name: "US Capitol, Washington DC", type: "federal", lat: 38.890, lng: -77.009, personnel: 5000, replacementValue: 12, description: "Legislative Branch" },
  { id: "f04", name: "White House, Washington DC", type: "federal", lat: 38.898, lng: -77.037, personnel: 500, replacementValue: 3, description: "Executive Office of the President" },
  { id: "f05", name: "CDC, Atlanta, GA", type: "federal", lat: 33.799, lng: -84.329, personnel: 10000, replacementValue: 4, description: "Centers for Disease Control" },
  { id: "f06", name: "Los Alamos National Lab, NM", type: "federal", lat: 35.879, lng: -106.297, personnel: 14000, replacementValue: 25, description: "Primary US nuclear weapons lab" },
  { id: "f07", name: "Sandia National Labs, NM", type: "federal", lat: 35.064, lng: -106.544, personnel: 14000, replacementValue: 15, description: "Nuclear security & engineering" },
  { id: "f08", name: "Oak Ridge National Lab, TN", type: "federal", lat: 36.009, lng: -84.351, personnel: 6000, replacementValue: 10, description: "DOE — isotopes & nuclear research" },
  { id: "f09", name: "Lawrence Livermore National Lab, CA", type: "federal", lat: 37.688, lng: -121.705, personnel: 8000, replacementValue: 12, description: "Nuclear stockpile stewardship" },
  { id: "f10", name: "Savannah River Site, SC", type: "federal", lat: 33.375, lng: -81.718, personnel: 12000, replacementValue: 40, description: "Nuclear materials processing" },
  { id: "f11", name: "Federal Reserve Bank, DC", type: "federal", lat: 38.895, lng: -77.048, personnel: 3000, replacementValue: 50, description: "Central bank / gold reserves" },
  { id: "f12", name: "FEMA National HQ, DC", type: "federal", lat: 38.892, lng: -77.016, personnel: 4000, replacementValue: 2, description: "Emergency Management HQ" },
  // ── Nuclear Power Plants ──
  { id: "n01", name: "Vogtle Nuclear Plant, GA", type: "nuclear", lat: 33.142, lng: -81.762, personnel: 5000, replacementValue: 35, description: "Newest US nuclear plant (AP1000)" },
  { id: "n02", name: "Palo Verde Nuclear, AZ", type: "nuclear", lat: 33.389, lng: -112.862, personnel: 4500, replacementValue: 20, description: "Largest US nuclear plant — 3 units" },
  { id: "n03", name: "Diablo Canyon Nuclear, CA", type: "nuclear", lat: 35.211, lng: -120.856, personnel: 1500, replacementValue: 15, description: "California's last nuclear plant" },
  { id: "n04", name: "Braidwood Nuclear, IL", type: "nuclear", lat: 41.243, lng: -88.228, personnel: 1600, replacementValue: 12, description: "2 PWR units, 2,386 MWe" },
  { id: "n05", name: "Byron Nuclear Station, IL", type: "nuclear", lat: 42.074, lng: -89.276, personnel: 1400, replacementValue: 11, description: "2 PWR units, 2,346 MWe" },
  { id: "n06", name: "Beaver Valley Nuclear, PA", type: "nuclear", lat: 40.622, lng: -80.432, personnel: 1700, replacementValue: 9, description: "2 PWR units, 1,872 MWe" },
  { id: "n07", name: "Surry Nuclear Power, VA", type: "nuclear", lat: 37.165, lng: -76.699, personnel: 1300, replacementValue: 8, description: "2 PWR units, 1,676 MWe" },
  { id: "n08", name: "Browns Ferry Nuclear, AL", type: "nuclear", lat: 34.700, lng: -87.119, personnel: 2000, replacementValue: 10, description: "3 BWR units, 3,284 MWe" },
  { id: "n09", name: "Sequoyah Nuclear, TN", type: "nuclear", lat: 35.226, lng: -85.090, personnel: 1500, replacementValue: 9, description: "2 PWR units, 2,317 MWe" },
  { id: "n10", name: "Point Beach Nuclear, WI", type: "nuclear", lat: 44.282, lng: -87.537, personnel: 700, replacementValue: 6, description: "2 PWR units, 1,268 MWe" },
  // ── Critical Infrastructure ──
  { id: "c01", name: "Hoover Dam, NV/AZ", type: "critical", lat: 36.016, lng: -114.737, personnel: 500, replacementValue: 30, description: "Critical SW power & water supply" },
  { id: "c02", name: "Grand Coulee Dam, WA", type: "critical", lat: 47.957, lng: -118.980, personnel: 400, replacementValue: 25, description: "Largest US hydroelectric plant" },
  { id: "c03", name: "Bonneville Dam, OR", type: "critical", lat: 45.645, lng: -121.940, personnel: 350, replacementValue: 12, description: "Columbia River power system" },
  { id: "c04", name: "Robert Moses Niagara, NY", type: "critical", lat: 43.167, lng: -79.033, personnel: 600, replacementValue: 8, description: "2,675 MW hydro station" },
]

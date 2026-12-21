export type PlaceType = 'restaurant' | 'cafe' | 'store' | 'mall' | 'park' | 'gas' | 'other'

/** Which restroom(s) the changing table is in. */
export type RestroomLocation = 'womens' | 'mens' | 'family'

export interface Amenities {
  liners: boolean
  wipes: boolean
  trash: boolean
  sink: boolean
}

export interface Station {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  placeType: PlaceType
  /** Empty when nobody has said which restroom it's in yet. */
  locations: RestroomLocation[]
  /** Missing when nobody has reported what's stocked yet. */
  amenities?: Amenities
  notes?: string
  /** false = a parent confirmed this place has NO changing table. Missing means it has one. */
  hasTable?: boolean
  /** known = built-in list, osm = OpenStreetMap, user = added in this browser */
  source: StationSource
  createdAt: string
}

export type StationSource = 'known' | 'osm' | 'user'

export interface Review {
  id: string
  stationId: string
  /** 1 (gross) to 5 (spotless) */
  cleanliness: number
  /** Baby friendliness of the place overall, 1–5 diapers (high chairs, space, staff). Older reviews may not have it. */
  friendliness?: number
  /** Was the table actually there and working? */
  working: boolean
  comment: string
  createdAt: string
}

export interface LatLng {
  lat: number
  lng: number
}

export const PLACE_LABELS: Record<PlaceType, string> = {
  restaurant: 'Restaurant',
  cafe: 'Café',
  store: 'Store',
  mall: 'Mall',
  park: 'Park',
  gas: 'Gas station',
  other: 'Other',
}

export const LOCATION_LABELS: Record<RestroomLocation, string> = {
  womens: "Women's room",
  mens: "Men's room",
  family: 'Family / unisex room',
}

export const SOURCE_LABELS: Record<StationSource, string> = {
  known: 'Verified by a parent',
  osm: 'From OpenStreetMap',
  user: 'Added by a parent',
}

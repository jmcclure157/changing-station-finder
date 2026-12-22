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
  /** Opening hours in OpenStreetMap form, e.g. "Mo-Fr 08:00-20:00; Sa 09:00-18:00". Missing = unknown. */
  hours?: string
  /** A chain store that usually has a changing table, not yet confirmed for this location. */
  likely?: boolean
  /** Parents who answered "yes, there's a table" (latest answer each). */
  confirmedBy?: number
  /** For places found online: where we read it, and when that source was written. */
  sourceUrl?: string
  sourceDate?: string
  /** known = built-in list, osm = OpenStreetMap, user = added in this browser */
  source: StationSource
  createdAt: string
}

export type StationSource = 'known' | 'osm' | 'user' | 'web'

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
  web: 'Found online',
}

/** One-tap answers to "Is there a changing table here?", each parent's latest answer counted once. */
export interface CheckTotal {
  stationId: string
  yes: number
  no: number
}

export const LIKELY_LABEL = 'Likely has one'
export const LIKELY_NOTE = 'This chain usually has a changing table, but no parent has confirmed this location yet. Leave a review if you check.'

/** Why a parent is reporting a place or review. */
export type ReportReason = 'table_gone' | 'wrong_info' | 'duplicate' | 'inappropriate' | 'other'

export const REPORT_LABELS: Record<ReportReason, string> = {
  table_gone: 'Changing table is gone or broken',
  wrong_info: 'Wrong info (name, address, restroom)',
  duplicate: 'Duplicate place',
  inappropriate: 'Inappropriate',
  other: 'Something else',
}

/** Longest note a report can carry (matches the database check). */
export const REPORT_NOTE_MAX = 1000

export interface ReportInput {
  stationId: string
  /** Set when reporting one review rather than the place. */
  reviewId?: string
  reason: ReportReason
  note?: string
}

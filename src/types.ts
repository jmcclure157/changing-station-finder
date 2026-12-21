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
  locations: RestroomLocation[]
  amenities: Amenities
  notes?: string
  createdAt: string
}

export interface Review {
  id: string
  stationId: string
  /** 1 (gross) to 5 (spotless) */
  cleanliness: number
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

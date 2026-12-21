import type { Station } from '../types'

/**
 * Places we know about, shipped with the app so everyone sees them. Most have a
 * changing table; ones with hasTable: false are confirmed NOT to have one, so
 * parents can check before booking. Add more here; keep ids stable because reviews point at them.
 */
const added = '2026-12-21T00:00:00.000Z'

export const KNOWN_STATIONS: Station[] = [
  {
    id: 'known-taverna-knox',
    name: 'Taverna',
    address: '3312 Knox St, Dallas, TX 75205',
    lat: 32.8240749,
    lng: -96.7907083,
    placeType: 'restaurant',
    locations: [],
    source: 'known',
    createdAt: added,
  },
  {
    id: 'known-sadelles-dallas',
    name: "Sadelle's",
    address: '1 Highland Park Village, Dallas, TX 75205',
    lat: 32.835155,
    lng: -96.8047235,
    placeType: 'restaurant',
    locations: [],
    source: 'known',
    createdAt: added,
  },
  {
    id: 'known-zizikis-travis-walk',
    name: "Ziziki's (Travis Walk)",
    address: '4514 Travis St #122, Dallas, TX 75205',
    lat: 32.8221746,
    lng: -96.7908154,
    placeType: 'restaurant',
    locations: [],
    source: 'known',
    createdAt: added,
  },
  {
    id: 'known-las-palmas-uptown',
    name: 'Las Palmas',
    address: '2708 Routh St, Dallas, TX 75201',
    lat: 32.797522,
    lng: -96.802653,
    placeType: 'restaurant',
    locations: [],
    hasTable: false,
    notes: 'A parent confirmed there is no changing table here.',
    source: 'known',
    createdAt: added,
  },
]

import type { PlaceType, RestroomLocation } from '../types'

/**
 * Places with a changing table that we found published online (venue pages and
 * DFWChild's guides), each with its source. Shown as "Found online" until parents
 * confirm them. Each has checked coordinates; a new one added without them is looked
 * up at deploy time (scripts/geocode-seeds.ts, saved as osm/seeds.json) and isn't shown
 * until then.
 */
export interface Seed {
  id: string
  name: string
  address: string
  placeType: PlaceType
  locations: RestroomLocation[]
  notes: string
  sourceUrl: string
  /** When the source was written or last updated, so parents know how fresh it is. */
  sourceDate: string
  /** Checked coordinates. Without them, the deploy looks the place up (osm/seeds.json). */
  lat?: number
  lng?: number
}

const DFWCHILD_BATHROOMS = 'https://dfwchild.com/best-family-bathrooms-in-dallas-fort-worth/'
const DFWCHILD_NURSING = 'https://dfwchild.com/nursing-nooks/'

export const SEEDS: Seed[] = [
  {
    id: 'web-northpark-center', lat: 32.868477, lng: -96.773648, name: 'NorthPark Center', address: '8687 N Central Expy, Dallas, TX 75225', placeType: 'mall',
    locations: ['family', 'womens'],
    notes: 'Family restrooms on levels 1 and 2; nursing rooms with padded changing tables. Nordstrom level 3 has a mother’s room with a changing table and a family restroom.',
    sourceUrl: DFWCHILD_NURSING, sourceDate: '2023',
  },
  {
    id: 'web-galleria-dallas', lat: 32.930291, lng: -96.819595, name: 'Galleria Dallas', address: '13350 Dallas Pkwy, Dallas, TX 75240', placeType: 'mall',
    locations: ['family', 'womens', 'mens'],
    notes: 'Changing stations in the family restrooms on level 3 (by the play area) and level 1 (by the ice rink), and in the level 3 ladies’ room. Nordstrom has them in its men’s and women’s restrooms.',
    sourceUrl: DFWCHILD_BATHROOMS, sourceDate: '2019',
  },
  {
    id: 'web-perot-museum', lat: 32.786927, lng: -96.806411, name: 'Perot Museum of Nature and Science', address: '2201 N Field St, Dallas, TX 75201', placeType: 'other',
    locations: ['womens', 'mens', 'family'],
    notes: 'Changing tables in all men’s and women’s restrooms. Family restroom with a changing table on level 1 (added 2023).',
    sourceUrl: DFWCHILD_NURSING, sourceDate: '2023',
  },
  {
    id: 'web-klyde-warren-childrens-park', lat: 32.789793, lng: -96.801174, name: 'Klyde Warren Park – Children’s Park', address: '2012 Woodall Rodgers Fwy, Dallas, TX 75201', placeType: 'park',
    locations: ['family'],
    notes: 'Spacious family restrooms with changing tables inside the gated Children’s Park.',
    sourceUrl: 'https://dfwchild.com/?p=78233', sourceDate: '2024',
  },
  {
    id: 'web-dallas-zoo', lat: 32.736973, lng: -96.814504, name: 'Dallas Zoo', address: '650 S R.L. Thornton Fwy, Dallas, TX 75203', placeType: 'other',
    locations: ['family'],
    notes: 'Family restrooms with child changing stations at Wonders of the Wild Amphitheater, Destination: Dinosaurs, Wildflower Ridge, Serengeti Grill, Base Camp and Simmons Hippo Outpost. Pumping space in Guest Services.',
    sourceUrl: 'https://www.dallaszoo.com/zoo-accessibility/', sourceDate: '2026',
  },
  {
    id: 'web-dallas-world-aquarium', lat: 32.783353, lng: -96.805237, name: 'Dallas World Aquarium', address: '1801 N Griffin St, Dallas, TX 75202', placeType: 'other',
    locations: [],
    notes: 'Most restrooms have diaper changing stations (marked in the Field Guide).',
    sourceUrl: 'https://dwazoo.com/accessibility/', sourceDate: '2026',
  },
  {
    id: 'web-nasher', lat: 32.788237, lng: -96.80015, name: 'Nasher Sculpture Center', address: '2001 Flora St, Dallas, TX 75201', placeType: 'other',
    locations: [],
    notes: 'Lower-level restrooms next to the quiet room have changing tables.',
    sourceUrl: DFWCHILD_NURSING, sourceDate: '2023',
  },
  {
    id: 'web-meyerson', lat: 32.789951, lng: -96.798626, name: 'Meyerson Symphony Center', address: '2301 Flora St, Dallas, TX 75201', placeType: 'other',
    locations: ['family'],
    notes: 'Parent’s room in the lower lobby has a changing table.',
    sourceUrl: DFWCHILD_NURSING, sourceDate: '2023',
  },
  {
    id: 'web-love-field', lat: 32.845241, lng: -96.847322, name: 'Dallas Love Field', address: '8008 Herb Kelleher Way, Dallas, TX 75235', placeType: 'other',
    locations: ['family'],
    notes: 'Self-cleaning Pluie changing tables in seven spots; family restrooms before and after security; nursing room near Sky Canyon.',
    sourceUrl: DFWCHILD_NURSING, sourceDate: '2023',
  },
  {
    id: 'web-dfw-terminal-c', lat: 32.8975, lng: -97.0355, name: 'DFW Airport Terminal C', address: '2400 Aviation Dr, DFW Airport, TX 75261', placeType: 'other',
    locations: ['womens', 'mens', 'family'],
    notes: 'High C gates: Pluie changing tables in the mothers’ room, family restroom, and men’s and women’s restrooms.',
    sourceUrl: DFWCHILD_NURSING, sourceDate: '2023',
  },
  {
    id: 'web-ikea-frisco', lat: 33.095773, lng: -96.820503, name: 'IKEA Frisco', address: '7171 Ikea Dr, Frisco, TX 75034', placeType: 'store',
    locations: ['womens', 'mens', 'family'],
    notes: 'Changing tables in men’s and women’s restrooms; family restrooms stocked with free diapers and wipes.',
    sourceUrl: DFWCHILD_BATHROOMS, sourceDate: '2019',
  },
  {
    id: 'web-ikea-grand-prairie', lat: 32.685597, lng: -97.020623, name: 'IKEA Grand Prairie', address: '1000 Ikea Way, Grand Prairie, TX 75050', placeType: 'store',
    locations: ['womens', 'mens', 'family'],
    notes: 'Changing tables in men’s and women’s restrooms; baby care room with a changing table by the restaurant.',
    sourceUrl: DFWCHILD_NURSING, sourceDate: '2023',
  },
  {
    id: 'web-stonebriar', lat: 33.099158, lng: -96.811292, name: 'Stonebriar Centre', address: '2601 Preston Rd, Frisco, TX 75034', placeType: 'mall',
    locations: ['family'],
    notes: 'Diaper changing rooms and family restrooms behind the level 2 carousel and on the lower level by Bath & Body Works.',
    sourceUrl: DFWCHILD_BATHROOMS, sourceDate: '2019',
  },
  {
    id: 'web-willow-bend', lat: 33.031261, lng: -96.832132, name: 'The Shops at Willow Bend', address: '6121 W Park Blvd, Plano, TX 75093', placeType: 'mall',
    locations: ['family'],
    notes: 'Three family restrooms (level 2 by Macy’s; level 1 by Dillard’s and the food court), each with a mother’s lounge with a changing table.',
    sourceUrl: DFWCHILD_BATHROOMS, sourceDate: '2019',
  },
  {
    id: 'web-clearfork', lat: 32.710042, lng: -97.399231, name: 'The Shops at Clearfork', address: '5188 Monahans Ave, Fort Worth, TX 76109', placeType: 'mall',
    locations: ['family'],
    notes: 'Nursing mothers’ lounge with a changing station; two family restrooms next door.',
    sourceUrl: DFWCHILD_NURSING, sourceDate: '2023',
  },
  {
    id: 'web-kimbell', lat: 32.748591, lng: -97.365079, name: 'Kimbell Art Museum', address: '3333 Camp Bowie Blvd, Fort Worth, TX 76107', placeType: 'other',
    locations: ['womens', 'mens', 'family'],
    notes: 'Changing tables in all women’s, men’s and family restrooms in both buildings.',
    sourceUrl: DFWCHILD_NURSING, sourceDate: '2023',
  },
  {
    id: 'web-fw-science-museum', lat: 32.744244, lng: -97.369259, name: 'Fort Worth Museum of Science and History', address: '1600 Gendy St, Fort Worth, TX 76107', placeType: 'other',
    locations: ['family'],
    notes: 'Parent’s room with a changing table and sink on the first floor of the Children’s Museum; family restroom next door.',
    sourceUrl: DFWCHILD_NURSING, sourceDate: '2023',
  },
  {
    id: 'web-globe-life-field', lat: 32.747642, lng: -97.084105, name: 'Globe Life Field', address: '734 Stadium Dr, Arlington, TX 76011', placeType: 'other',
    locations: ['family'],
    notes: 'Pluie changing tables in the mothers’ rooms behind sections 103 and 207.',
    sourceUrl: DFWCHILD_NURSING, sourceDate: '2023',
  },
]

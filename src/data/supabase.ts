import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { AuthService, AuthUser } from '../lib/auth'
import { cleanZip, type Profile } from '../lib/profile'
import { isValidRating } from '../lib/ratings'
import type { Amenities, CheckTotal, PlaceType, ReportInput, RestroomLocation, Review, Station } from '../types'
import { checkReport, cleanFeedback, type DataStore, type FeedbackInput } from './store'

export function makeClient(url: string, key: string): SupabaseClient {
  return createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
}

interface StationRow {
  id: string
  name: string
  address: string
  lat: number
  lng: number
  place_type: PlaceType
  locations: RestroomLocation[]
  amenities: Amenities | null
  notes: string | null
  has_table: boolean
  opening_hours?: string | null
  created_at: string
}

interface ReviewRow {
  id: string
  station_id: string
  cleanliness: number
  friendliness: number | null
  working: boolean
  comment: string
  created_at: string
}

export function stationFromRow(r: StationRow): Station {
  return {
    id: r.id,
    name: r.name,
    address: r.address,
    lat: r.lat,
    lng: r.lng,
    placeType: r.place_type,
    locations: r.locations ?? [],
    amenities: r.amenities ?? undefined,
    notes: r.notes ?? undefined,
    hasTable: r.has_table ? undefined : false,
    hours: r.opening_hours ?? undefined,
    source: 'user',
    createdAt: r.created_at,
  }
}

export function reviewFromRow(r: ReviewRow): Review {
  return {
    id: r.id,
    stationId: r.station_id,
    cleanliness: r.cleanliness,
    friendliness: r.friendliness ?? undefined,
    working: r.working,
    comment: r.comment,
    createdAt: r.created_at,
  }
}

const userOf = (u: { id: string; email?: string; is_anonymous?: boolean } | null | undefined): AuthUser | null =>
  u ? { id: u.id, email: u.email || null, anonymous: Boolean(u.is_anonymous) } : null

// The child's name stays on the phone: it is never sent to the database.
const profileMetadata = (profile: Profile) => ({
  // Picked up by the database trigger that creates the profile row.
  child_name: null,
  zip: cleanZip(profile.zip),
  zip_lat: profile.zipCenter?.lat ?? null,
  zip_lng: profile.zipCenter?.lng ?? null,
})

const backHere = () => window.location.origin + window.location.pathname

/** Shared stations and reviews. Reading is open to everyone; writing needs a signed-in parent. */
export class SupabaseStore implements DataStore {
  private db: SupabaseClient
  constructor(db: SupabaseClient) {
    this.db = db
  }

  async listStations(): Promise<Station[]> {
    const { data, error } = await this.db.from('stations').select('*').order('created_at').limit(2000)
    if (error) throw error
    return (data as StationRow[]).map(stationFromRow)
  }

  async addStation(input: Omit<Station, 'id' | 'createdAt' | 'source'>): Promise<Station> {
    const { data, error } = await this.db
      .from('stations')
      .insert({
        name: input.name,
        address: input.address,
        lat: input.lat,
        lng: input.lng,
        place_type: input.placeType,
        locations: input.locations,
        amenities: input.amenities ?? null,
        notes: input.notes ?? null,
        has_table: input.hasTable !== false,
        opening_hours: input.hours ?? null,
      })
      .select()
      .single()
    if (error) throw error
    return stationFromRow(data as StationRow)
  }

  async listReviews(): Promise<Review[]> {
    const { data, error } = await this.db.from('reviews').select('*').order('created_at').limit(5000)
    if (error) throw error
    return (data as ReviewRow[]).map(reviewFromRow)
  }

  async addReview(input: Omit<Review, 'id' | 'createdAt'>): Promise<Review> {
    if (!isValidRating(input.cleanliness)) throw new Error('Cleanliness must be 1–5 diapers')
    if (input.friendliness !== undefined && !isValidRating(input.friendliness)) {
      throw new Error('Baby friendliness must be 1–5 diapers')
    }
    const { data, error } = await this.db
      .from('reviews')
      .insert({
        station_id: input.stationId,
        cleanliness: input.cleanliness,
        friendliness: input.friendliness ?? null,
        working: input.working,
        comment: input.comment,
      })
      .select()
      .single()
    if (error) throw error
    return reviewFromRow(data as ReviewRow)
  }

  /** Anyone can send feedback, signed in or not. Insert only: the API can't read it back (see the feedback migration). */
  async sendFeedback(input: FeedbackInput): Promise<void> {
    const { message, contact } = cleanFeedback(input)
    const page = window.location.pathname.slice(0, 200)
    const { error } = await this.db.from('feedback').insert({ message, contact, page })
    if (error) throw error
  }

  async addReport(input: ReportInput): Promise<void> {
    const note = checkReport(input)
    // Insert only: parents can't read reports back, so no .select(). user_id is filled in by the database.
    const { error } = await this.db.from('reports').insert({
      station_id: input.stationId,
      review_id: input.reviewId ?? null,
      reason: input.reason,
      note: note ?? null,
    })
    if (error) throw error
  }

  async listChecks(): Promise<CheckTotal[]> {
    const { data, error } = await this.db.from('check_totals').select('station_id, yes, no').limit(20000)
    if (error) throw error
    return (data as { station_id: string; yes: number; no: number }[]).map((r) => ({ stationId: r.station_id, yes: r.yes, no: r.no }))
  }

  async addCheck(stationId: string, hasTable: boolean): Promise<void> {
    // Insert only; user_id is filled in by the database and the totals count each parent's latest answer.
    const { error } = await this.db.from('checks').insert({ station_id: stationId, has_table: hasTable })
    if (error) throw error
  }
}

export class SupabaseAuth implements AuthService {
  readonly enabled = true
  private db: SupabaseClient
  /** Fresh bot-check token per sign-in call; undefined when spam protection is off. */
  private getCaptchaToken?: () => Promise<string | undefined>
  constructor(db: SupabaseClient, getCaptchaToken?: () => Promise<string | undefined>) {
    this.db = db
    this.getCaptchaToken = getCaptchaToken
  }

  async currentUser(): Promise<AuthUser | null> {
    const { data } = await this.db.auth.getSession()
    return userOf(data.session?.user)
  }

  onChange(cb: (user: AuthUser | null) => void): () => void {
    const { data } = this.db.auth.onAuthStateChange((_event, session) => cb(userOf(session?.user)))
    return () => data.subscription.unsubscribe()
  }

  async startAnonymous(profile: Profile): Promise<AuthUser> {
    const captchaToken = await this.getCaptchaToken?.()
    const { data, error } = await this.db.auth.signInAnonymously({
      options: { data: profileMetadata(profile), ...(captchaToken ? { captchaToken } : {}) },
    })
    if (error) throw error
    const user = userOf(data.user)
    if (!user) throw new Error('No account was created.')
    return user
  }

  async addEmail(email: string): Promise<void> {
    const { error } = await this.db.auth.updateUser({ email: email.trim() }, { emailRedirectTo: backHere() })
    if (error) throw error
  }

  async sendSignInLink(email: string): Promise<void> {
    const captchaToken = await this.getCaptchaToken?.()
    const { error } = await this.db.auth.signInWithOtp({
      email: email.trim(),
      // Only for accounts that already have this email; new parents don't need one.
      options: { shouldCreateUser: false, emailRedirectTo: backHere(), ...(captchaToken ? { captchaToken } : {}) },
    })
    if (error) throw error
  }

  async signOut(): Promise<void> {
    const { error } = await this.db.auth.signOut()
    if (error) throw error
  }

  async loadProfile(user: AuthUser): Promise<Profile | null> {
    const { data, error } = await this.db
      .from('profiles')
      .select('zip, zip_lat, zip_lng')
      .eq('id', user.id)
      .maybeSingle()
    if (error) throw error
    if (!data) return null
    return {
      // The name lives only on the phone; the account has the zip.
      childName: '',
      zip: data.zip ?? '',
      zipCenter: data.zip_lat != null && data.zip_lng != null ? { lat: data.zip_lat, lng: data.zip_lng } : undefined,
    }
  }

  async saveProfile(user: AuthUser, profile: Profile): Promise<void> {
    const { error } = await this.db.from('profiles').upsert({
      id: user.id,
      // Never the child's name (the column is NOT NULL, so blank it; this also clears any saved before).
      child_name: '',
      zip: cleanZip(profile.zip),
      zip_lat: profile.zipCenter?.lat ?? null,
      zip_lng: profile.zipCenter?.lng ?? null,
      updated_at: new Date().toISOString(),
    })
    if (error) throw error
  }
}

import { isValidRating } from '../lib/ratings'
import { REPORT_LABELS, REPORT_NOTE_MAX, type CheckTotal, type ReportInput, type Review, type Station } from '../types'

/**
 * Everything the UI needs from storage for user-added stations and reviews.
 * The first version keeps data in the browser (LocalStore); a shared backend such as Supabase can implement this
 * same interface later without touching the UI.
 */
export interface DataStore {
  listStations(): Promise<Station[]>
  addStation(input: Omit<Station, 'id' | 'createdAt' | 'source'>): Promise<Station>
  listReviews(): Promise<Review[]>
  addReview(input: Omit<Review, 'id' | 'createdAt'>): Promise<Review>
  /** Feedback about the app itself, from Settings. Works without an account. */
  sendFeedback(input: FeedbackInput): Promise<void>
  /** File a report about a place (or one of its reviews). Reports can't be read back by parents. */
  addReport(input: ReportInput): Promise<void>
  /** Totals of "Is there a changing table here?" answers per place. */
  listChecks(): Promise<CheckTotal[]>
  /** Record this parent's answer for a place (a later answer replaces an earlier one). */
  addCheck(stationId: string, hasTable: boolean): Promise<void>
}

export interface FeedbackInput {
  message: string
  /** Optional email or phone so we can reply. */
  contact?: string
}

export const FEEDBACK_MAX = 2000
export const CONTACT_MAX = 200

/** Trims and checks feedback before it's stored or sent. */
export function cleanFeedback(input: FeedbackInput): { message: string; contact: string | null } {
  const message = input.message.trim()
  const contact = input.contact?.trim() || null
  if (!message) throw new Error('Please write a little feedback first.')
  if (message.length > FEEDBACK_MAX) throw new Error(`Feedback can be up to ${FEEDBACK_MAX} characters.`)
  if (contact && contact.length > CONTACT_MAX) throw new Error(`Contact info can be up to ${CONTACT_MAX} characters.`)
  return { message, contact }
}

/** Checks a report before saving; returns the note trimmed, or undefined when empty. */
export function checkReport(input: ReportInput): string | undefined {
  if (!(input.reason in REPORT_LABELS)) throw new Error('Pick a reason')
  const note = input.note?.trim() || undefined
  if (note && note.length > REPORT_NOTE_MAX) throw new Error(`Keep the note under ${REPORT_NOTE_MAX} characters`)
  return note
}

const STATIONS_KEY = 'csf.stations.v1'
const REVIEWS_KEY = 'csf.reviews.v1'
const FEEDBACK_KEY = 'csf.feedback.v1'
const REPORTS_KEY = 'csf.reports.v1'
const CHECKS_KEY = 'csf.checks.v1'

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)
}

export class LocalStore implements DataStore {
  private storage: Storage

  constructor(storage: Storage = window.localStorage) {
    this.storage = storage
    this.removeSampleData()
  }

  /** v0.1 seeded made-up "(sample)" places with ids starting "seed-"; clear them out. */
  private removeSampleData(): void {
    const stations = this.read<Station>(STATIONS_KEY)
    const reviews = this.read<Review>(REVIEWS_KEY)
    const isSeed = (id: string) => id.startsWith('seed-')
    if (stations.some((s) => isSeed(s.id)) || reviews.some((r) => isSeed(r.id))) {
      this.write(STATIONS_KEY, stations.filter((s) => !isSeed(s.id)))
      this.write(REVIEWS_KEY, reviews.filter((r) => !isSeed(r.id) && !isSeed(r.stationId)))
    }
  }

  private read<T>(key: string): T[] {
    try {
      return JSON.parse(this.storage.getItem(key) ?? '[]') as T[]
    } catch {
      return []
    }
  }

  private write<T>(key: string, value: T[]): void {
    this.storage.setItem(key, JSON.stringify(value))
  }

  async listStations(): Promise<Station[]> {
    return this.read<Station>(STATIONS_KEY).map((s) => ({ ...s, source: 'user' as const }))
  }

  async addStation(input: Omit<Station, 'id' | 'createdAt' | 'source'>): Promise<Station> {
    const station: Station = { ...input, id: newId(), source: 'user', createdAt: new Date().toISOString() }
    this.write(STATIONS_KEY, [...this.read<Station>(STATIONS_KEY), station])
    return station
  }

  async listReviews(): Promise<Review[]> {
    return this.read<Review>(REVIEWS_KEY)
  }

  async addReview(input: Omit<Review, 'id' | 'createdAt'>): Promise<Review> {
    if (!isValidRating(input.cleanliness)) throw new Error('Cleanliness must be 1–5 diapers')
    if (input.friendliness !== undefined && !isValidRating(input.friendliness)) {
      throw new Error('Baby friendliness must be 1–5 diapers')
    }
    const review: Review = { ...input, id: newId(), createdAt: new Date().toISOString() }
    this.write(REVIEWS_KEY, [...this.read<Review>(REVIEWS_KEY), review])
    return review
  }

  async sendFeedback(input: FeedbackInput): Promise<void> {
    const entry = { ...cleanFeedback(input), id: newId(), createdAt: new Date().toISOString() }
    this.write(FEEDBACK_KEY, [...this.read(FEEDBACK_KEY), entry])
  }

  async addReport(input: ReportInput): Promise<void> {
    const note = checkReport(input)
    const report = { id: newId(), stationId: input.stationId, reviewId: input.reviewId, reason: input.reason, note, createdAt: new Date().toISOString() }
    this.write(REPORTS_KEY, [...this.read(REPORTS_KEY), report])
  }

  async listChecks(): Promise<CheckTotal[]> {
    return this.read<{ stationId: string; hasTable: boolean }>(CHECKS_KEY).map((c) => ({
      stationId: c.stationId, yes: c.hasTable ? 1 : 0, no: c.hasTable ? 0 : 1,
    }))
  }

  async addCheck(stationId: string, hasTable: boolean): Promise<void> {
    // On one device there's one parent, so keep only the latest answer per place.
    const others = this.read<{ stationId: string; hasTable: boolean }>(CHECKS_KEY).filter((c) => c.stationId !== stationId)
    this.write(CHECKS_KEY, [...others, { stationId, hasTable }])
  }
}

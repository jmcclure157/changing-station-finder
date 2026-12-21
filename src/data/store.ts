import type { Review, Station } from '../types'
import { seedReviews, seedStations } from './seed'

/**
 * Everything the UI needs from storage. The first version keeps data in the
 * browser (LocalStore); a shared backend such as Supabase can implement this
 * same interface later without touching the UI.
 */
export interface DataStore {
  listStations(): Promise<Station[]>
  addStation(input: Omit<Station, 'id' | 'createdAt'>): Promise<Station>
  listReviews(): Promise<Review[]>
  addReview(input: Omit<Review, 'id' | 'createdAt'>): Promise<Review>
}

const STATIONS_KEY = 'csf.stations.v1'
const REVIEWS_KEY = 'csf.reviews.v1'

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)
}

export class LocalStore implements DataStore {
  private storage: Storage

  constructor(storage: Storage = window.localStorage) {
    this.storage = storage
    if (this.storage.getItem(STATIONS_KEY) === null) {
      this.write(STATIONS_KEY, seedStations)
      this.write(REVIEWS_KEY, seedReviews)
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
    return this.read<Station>(STATIONS_KEY)
  }

  async addStation(input: Omit<Station, 'id' | 'createdAt'>): Promise<Station> {
    const station: Station = { ...input, id: newId(), createdAt: new Date().toISOString() }
    this.write(STATIONS_KEY, [...this.read<Station>(STATIONS_KEY), station])
    return station
  }

  async listReviews(): Promise<Review[]> {
    return this.read<Review>(REVIEWS_KEY)
  }

  async addReview(input: Omit<Review, 'id' | 'createdAt'>): Promise<Review> {
    if (input.cleanliness < 1 || input.cleanliness > 5) {
      throw new Error('Cleanliness must be between 1 and 5')
    }
    const review: Review = { ...input, id: newId(), createdAt: new Date().toISOString() }
    this.write(REVIEWS_KEY, [...this.read<Review>(REVIEWS_KEY), review])
    return review
  }
}

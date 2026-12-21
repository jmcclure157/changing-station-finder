import type { Review } from '../types'

export interface RatingSummary {
  average: number | null
  count: number
  /** Share of reviews that said the table was there and working (0–1). */
  workingRate: number | null
}

export function summarize(reviews: Review[]): RatingSummary {
  if (reviews.length === 0) return { average: null, count: 0, workingRate: null }
  const total = reviews.reduce((sum, r) => sum + r.cleanliness, 0)
  const working = reviews.filter((r) => r.working).length
  return {
    average: Math.round((total / reviews.length) * 10) / 10,
    count: reviews.length,
    workingRate: working / reviews.length,
  }
}

export function stars(value: number): string {
  const full = Math.round(value)
  return '★'.repeat(full) + '☆'.repeat(5 - full)
}

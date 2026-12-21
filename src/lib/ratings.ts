import type { Review } from '../types'

export interface RatingSummary {
  /** Average cleanliness of the changing table, 1–5 diapers. */
  average: number | null
  count: number
  /** Average baby friendliness of the place, 1–5 diapers. */
  friendliness: number | null
  friendlinessCount: number
  /** Share of reviews that said the table was there and working (0–1). */
  workingRate: number | null
}

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null)

export function summarize(reviews: Review[]): RatingSummary {
  const friendly = reviews.map((r) => r.friendliness).filter((v): v is number => typeof v === 'number')
  return {
    average: avg(reviews.map((r) => r.cleanliness)),
    count: reviews.length,
    friendliness: avg(friendly),
    friendlinessCount: friendly.length,
    workingRate: reviews.length ? reviews.filter((r) => r.working).length / reviews.length : null,
  }
}

export function isValidRating(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5
}

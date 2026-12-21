/**
 * Supabase project for accounts and shared stations/reviews.
 * The publishable key is designed to be public (it only reaches what the database's
 * row-level security allows), so it is fine to ship in the browser bundle.
 * Override with VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY, or set both to ""
 * to run fully offline with browser storage.
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? 'https://colazgchmshkmsgxewph.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY: string =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_ivqM5doG0aEy5LYuLKA2fg_HcAUeOF7'

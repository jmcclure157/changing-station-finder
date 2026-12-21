import { vi } from 'vitest'
import type { AuthService, AuthUser } from '../lib/auth'
import type { Profile } from '../lib/profile'

/** In-memory AuthService for tests. */
export function fakeAuth(opts: { user?: AuthUser | null; profile?: Profile | null; confirmEmail?: boolean } = {}) {
  let user = opts.user ?? null
  let profile = opts.profile ?? null
  const listeners = new Set<(u: AuthUser | null) => void>()
  const emit = () => listeners.forEach((l) => l(user))
  const auth: AuthService = {
    enabled: true,
    currentUser: async () => user,
    onChange: (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    signUp: vi.fn(async ({ email, profile: p }) => {
      profile = p
      if (opts.confirmEmail) return { needsConfirmation: true }
      user = { id: 'u1', email }
      emit()
      return { needsConfirmation: false }
    }),
    signIn: vi.fn(async (email: string, password: string) => {
      if (password !== 'correct-horse') throw new Error('Invalid login credentials')
      user = { id: 'u1', email }
      emit()
    }),
    signOut: vi.fn(async () => {
      user = null
      emit()
    }),
    loadProfile: async () => profile,
    saveProfile: vi.fn(async (_u, p) => {
      profile = p
    }),
  }
  return auth
}

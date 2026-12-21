import { vi } from 'vitest'
import type { AuthService, AuthUser } from '../lib/auth'
import type { Profile } from '../lib/profile'

/** What the account keeps: like the real database, never the child's name. */
const stored = (p: Profile): Profile => ({ ...p, childName: '' })

/** In-memory AuthService for tests. */
export function fakeAuth(opts: { user?: AuthUser | null; profile?: Profile | null; failAnonymous?: boolean } = {}) {
  let user = opts.user ?? null
  let profile = opts.profile ? stored(opts.profile) : null
  const listeners = new Set<(u: AuthUser | null) => void>()
  const emit = () => listeners.forEach((l) => l(user))
  const auth: AuthService & { stored: () => Profile | null } = {
    enabled: true,
    currentUser: async () => user,
    onChange: (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    startAnonymous: vi.fn(async (p: Profile) => {
      if (opts.failAnonymous) throw new Error('Anonymous sign-ins are disabled')
      profile = stored(p)
      user = { id: 'anon1', email: null, anonymous: true }
      emit()
      return user
    }),
    addEmail: vi.fn(async (email: string) => {
      if (email === 'taken@example.com') throw new Error('A user with this email address has already been registered')
    }),
    sendSignInLink: vi.fn(async (email: string) => {
      if (email === 'nobody@example.com') throw new Error('Signups not allowed for otp')
    }),
    signOut: vi.fn(async () => {
      user = null
      emit()
    }),
    loadProfile: async () => profile,
    saveProfile: vi.fn(async (_u, p) => {
      profile = stored(p)
    }),
    /** Test helper: what the account holds right now. */
    stored: () => profile,
  }
  return auth
}

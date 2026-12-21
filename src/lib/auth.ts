import type { Profile } from './profile'

export interface AuthUser {
  id: string
  /** Null for accounts made without an email (the default). */
  email: string | null
  /** True until the parent adds an email. The account only lives on this device. */
  anonymous: boolean
}

/**
 * Accounts. Parents never have to give an email: an account is made quietly on
 * their device the first time they need one. They can add an email later
 * (no password, just a link) to keep it across phones. The app also runs with
 * no accounts at all (NoAuth), using browser storage only.
 */
export interface AuthService {
  readonly enabled: boolean
  currentUser(): Promise<AuthUser | null>
  /** Calls back on sign-in / sign-out. Returns an unsubscribe function. */
  onChange(cb: (user: AuthUser | null) => void): () => void
  /** Make an account for this device with no email. */
  startAnonymous(profile: Profile): Promise<AuthUser>
  /** Attach an email to this device's account; they confirm with a link we email them. */
  addEmail(email: string): Promise<void>
  /** Email a sign-in link for an account that already has an email. */
  sendSignInLink(email: string): Promise<void>
  signOut(): Promise<void>
  loadProfile(user: AuthUser): Promise<Profile | null>
  saveProfile(user: AuthUser, profile: Profile): Promise<void>
}

const off = async () => {
  throw new Error('Accounts are not set up in this build.')
}

export const NoAuth: AuthService = {
  enabled: false,
  currentUser: async () => null,
  onChange: () => () => {},
  startAnonymous: off,
  addEmail: off,
  sendSignInLink: off,
  signOut: async () => {},
  loadProfile: async () => null,
  saveProfile: async () => {},
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

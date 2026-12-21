import type { Profile } from './profile'

export interface AuthUser {
  id: string
  email: string
}

export interface SignUpInput {
  email: string
  password: string
  profile: Profile
}

/** Accounts. The app also runs without one (NoAuth) using browser storage only. */
export interface AuthService {
  readonly enabled: boolean
  currentUser(): Promise<AuthUser | null>
  /** Calls back on sign-in / sign-out. Returns an unsubscribe function. */
  onChange(cb: (user: AuthUser | null) => void): () => void
  /** needsConfirmation: true when the user must click the link in their email first. */
  signUp(input: SignUpInput): Promise<{ needsConfirmation: boolean }>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  loadProfile(user: AuthUser): Promise<Profile | null>
  saveProfile(user: AuthUser, profile: Profile): Promise<void>
}

export const NoAuth: AuthService = {
  enabled: false,
  currentUser: async () => null,
  onChange: () => () => {},
  signUp: async () => {
    throw new Error('Accounts are not set up in this build.')
  },
  signIn: async () => {
    throw new Error('Accounts are not set up in this build.')
  },
  signOut: async () => {},
  loadProfile: async () => null,
  saveProfile: async () => {},
}

export const MIN_PASSWORD_LENGTH = 8

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

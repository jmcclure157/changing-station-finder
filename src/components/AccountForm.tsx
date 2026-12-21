import { useState } from 'react'
import { isValidEmail, MIN_PASSWORD_LENGTH, type AuthService } from '../lib/auth'
import { cleanName, cleanZip, MAX_NAME_LENGTH, type Profile, type ZipLookup } from '../lib/profile'

export type AccountMode = 'signup' | 'signin'

interface Props {
  auth: AuthService
  lookupZip: ZipLookup
  initialMode?: AccountMode
  initialProfile?: Profile
  onSignedUp: (profile: Profile, needsConfirmation: boolean) => void
  onSignedIn: () => void
}

function friendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (/invalid login credentials/i.test(msg)) return 'That email and password don’t match. Try again?'
  if (/already registered|already exists/i.test(msg)) return 'There’s already an account with that email. Sign in instead.'
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first: check your inbox for our link.'
  if (/rate limit|too many/i.test(msg)) return 'Too many tries. Wait a minute and try again.'
  return msg || 'Something went wrong. Please try again.'
}

/** Create an account (email, password, child's name, zip) or sign in. */
export function AccountForm({ auth, lookupZip, initialMode = 'signup', initialProfile, onSignedUp, onSignedIn }: Props) {
  const [mode, setMode] = useState<AccountMode>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [childName, setChildName] = useState(initialProfile?.childName ?? '')
  const [zip, setZip] = useState(initialProfile?.zip ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const signup = mode === 'signup'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!isValidEmail(email)) return setError('Enter a valid email address.')
    if (password.length < (signup ? MIN_PASSWORD_LENGTH : 1)) {
      return setError(signup ? `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.` : 'Enter your password.')
    }
    setBusy(true)
    try {
      if (!signup) {
        await auth.signIn(email, password)
        onSignedIn()
        return
      }
      const z = zip.trim() ? cleanZip(zip) : ''
      if (zip.trim() && !z) {
        setError('Enter a 5-digit US zip code, or leave it blank.')
        return
      }
      let zipCenter = z && z === initialProfile?.zip ? initialProfile.zipCenter : undefined
      if (z && !zipCenter) {
        try {
          zipCenter = (await lookupZip(z)) ?? undefined
          if (!zipCenter) {
            setError(`We couldn't find zip code ${z}. Check it and try again.`)
            return
          }
        } catch {
          // Lookup service unavailable: keep the zip and carry on.
        }
      }
      const profile: Profile = { childName: cleanName(childName), zip: z, zipCenter }
      const { needsConfirmation } = await auth.signUp({ email, password, profile })
      onSignedUp(profile, needsConfirmation)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="toggle" role="tablist" aria-label="Account">
        <button type="button" role="tab" aria-selected={signup} className={signup ? 'on' : ''} onClick={() => setMode('signup')}>Create account</button>
        <button type="button" role="tab" aria-selected={!signup} className={!signup ? 'on' : ''} onClick={() => setMode('signin')}>Sign in</button>
      </div>
      <label className="field">
        <span>Email</span>
        <input type="email" value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        <span>Password</span>
        <input
          type="password"
          value={password}
          autoComplete={signup ? 'new-password' : 'current-password'}
          onChange={(e) => setPassword(e.target.value)}
        />
        {signup && <small className="hint">At least {MIN_PASSWORD_LENGTH} characters.</small>}
      </label>
      {signup && (
        <>
          <label className="field">
            <span>Your little one's name</span>
            <input value={childName} maxLength={MAX_NAME_LENGTH} placeholder="e.g. Rocky" autoComplete="off" onChange={(e) => setChildName(e.target.value)} />
          </label>
          <label className="field">
            <span>Home zip code</span>
            <input value={zip} inputMode="numeric" autoComplete="postal-code" placeholder="e.g. 75205" maxLength={10} onChange={(e) => setZip(e.target.value)} />
            <small className="hint">We start the map here when location is off.</small>
          </label>
        </>
      )}
      {error && <p className="warn" role="alert">{error}</p>}
      <button className="button" type="submit" disabled={busy}>
        {busy ? 'One moment…' : signup ? 'Create account' : 'Sign in'}
      </button>
    </form>
  )
}

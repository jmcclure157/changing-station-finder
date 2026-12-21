import { useState } from 'react'
import type { AuthService } from '../lib/auth'
import { EMPTY_PROFILE, type Profile, type ZipLookup } from '../lib/profile'
import { AccountForm } from './AccountForm'
import { ProfileForm } from './ProfileForm'

interface Props {
  auth: AuthService
  lookupZip: ZipLookup
  /** Finished with a profile kept on this device (no account, or account awaiting email confirmation). */
  onDone: (p: Profile) => void
  /** Signed in: the app loads the profile from the account. */
  onSignedIn: () => void
}

export function Welcome({ auth, lookupZip, onDone, onSignedIn }: Props) {
  const [confirmFor, setConfirmFor] = useState<Profile | null>(null)

  return (
    <div className="welcome">
      <div className="welcome__card">
        <p className="wordmark">changy<span>.</span></p>
        {confirmFor ? (
          <>
            <h1>Check your email</h1>
            <p>We sent you a link to confirm your account. Tap it, then sign in from Settings. You can start browsing now.</p>
            <button type="button" className="button" onClick={() => onDone(confirmFor)}>Start browsing</button>
          </>
        ) : (
          <>
            <h1>Clean changing tables, wherever you are.</h1>
            <p className="muted">
              {auth.enabled
                ? 'Create a free account to leave reviews and add places. You can change your details any time in Settings.'
                : 'Tell us a little about your crew so we can make it yours. You can change this any time in Settings.'}
            </p>
            {auth.enabled ? (
              <AccountForm
                auth={auth}
                lookupZip={lookupZip}
                onSignedUp={(p, needsConfirmation) => (needsConfirmation ? setConfirmFor(p) : onDone(p))}
                onSignedIn={onSignedIn}
              />
            ) : (
              <ProfileForm initial={EMPTY_PROFILE} lookupZip={lookupZip} submitLabel="Let's go" onSave={onDone} />
            )}
            <button type="button" className="link welcome__skip" onClick={() => onDone(EMPTY_PROFILE)}>
              {auth.enabled ? 'Just browse for now' : 'Skip for now'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}

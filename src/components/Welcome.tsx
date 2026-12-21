import { useState } from 'react'
import type { AuthService } from '../lib/auth'
import { EMPTY_PROFILE, type Profile, type ZipLookup } from '../lib/profile'
import { EmailLinkForm } from './EmailLinkForm'
import { ProfileForm } from './ProfileForm'

interface Props {
  auth: AuthService
  lookupZip: ZipLookup
  /** Finished with a profile. No email needed: the app makes an account for this device when one's needed. */
  onDone: (p: Profile) => void
}

export function Welcome({ auth, lookupZip, onDone }: Props) {
  const [signingIn, setSigningIn] = useState(false)

  return (
    <div className="welcome">
      <div className="welcome__card">
        <p className="wordmark">changy<span>.</span></p>
        {signingIn ? (
          <>
            <h1>Welcome back</h1>
            <p className="muted">Enter the email you saved your account with and we’ll send you a link. No password needed.</p>
            <EmailLinkForm auth={auth} mode="signin" />
            <button type="button" className="link welcome__skip" onClick={() => setSigningIn(false)}>Back</button>
          </>
        ) : (
          <>
            <h1>Clean changing tables, wherever you are.</h1>
            <p className="muted">Tell us a little about your crew so we can make it yours. Your little one’s name stays on this phone. No email or password needed. You can change this any time in Settings.</p>
            <ProfileForm initial={EMPTY_PROFILE} lookupZip={lookupZip} submitLabel="Let's go" onSave={onDone} />
            <button type="button" className="link welcome__skip" onClick={() => onDone(EMPTY_PROFILE)}>Skip for now</button>
            {auth.enabled && (
              <button type="button" className="link welcome__skip" onClick={() => setSigningIn(true)}>Used changy before? Sign in with email</button>
            )}
          </>
        )}
        <a className="link welcome__privacy" href="./privacy.html">Privacy</a>
      </div>
    </div>
  )
}

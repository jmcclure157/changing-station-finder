import { useState } from 'react'
import type { AuthService, AuthUser } from '../lib/auth'
import type { Profile, ZipLookup } from '../lib/profile'
import type { FeedbackInput } from '../data/store'
import { EmailLinkForm } from './EmailLinkForm'
import { FeedbackForm } from './FeedbackForm'
import { InstallApp } from './InstallApp'
import { ProfileForm } from './ProfileForm'

interface Props {
  profile: Profile
  user: AuthUser | null
  auth: AuthService
  lookupZip: ZipLookup
  onSave: (p: Profile) => void
  onSendFeedback: (input: FeedbackInput) => Promise<void>
  onClose: () => void
}

export function Settings({ profile, user, auth, lookupZip, onSave, onSendFeedback, onClose }: Props) {
  const [signingIn, setSigningIn] = useState(false)
  const hasEmail = Boolean(user && !user.anonymous && user.email)

  return (
    <section className="detail" aria-label="Settings">
      <button className="detail__close" onClick={onClose} aria-label="Close settings">✕</button>
      <h2>Settings</h2>

      <h3>Your family</h3>
      <ProfileForm key={`${profile.childName}|${profile.zip}`} initial={profile} lookupZip={lookupZip} submitLabel="Save" onSave={(p) => { onSave(p); onClose() }} />

      {auth.enabled && (
        <div className="account">
          <h3>Account</h3>
          {hasEmail ? (
            <div className="account__row">
              <span>Saved with <strong>{user!.email}</strong></span>
              <button type="button" className="link" onClick={() => void auth.signOut()}>Sign out</button>
            </div>
          ) : signingIn ? (
            <>
              <p className="muted">Enter the email you saved your account with. We’ll send a sign-in link.</p>
              <EmailLinkForm auth={auth} mode="signin" />
              <button type="button" className="link" onClick={() => setSigningIn(false)}>Back</button>
            </>
          ) : (
            <>
              <p className="muted">
                {user
                  ? 'Your reviews are saved on this phone. Add your email to keep them if you switch phones. Optional, no password.'
                  : 'No account needed to browse or review. Optional: sign in with email to bring back an account you saved.'}
              </p>
              {user && <EmailLinkForm auth={auth} mode="add" />}
              <button type="button" className="link" onClick={() => setSigningIn(true)}>Already saved an account? Sign in with email</button>
            </>
          )}
        </div>
      )}

      <InstallApp />

      <div className="feedback">
        <h3>Send feedback</h3>
        <FeedbackForm onSend={onSendFeedback} />
      </div>

      <p className="settings__privacy"><a className="link" href="./privacy.html">Privacy</a></p>
    </section>
  )
}

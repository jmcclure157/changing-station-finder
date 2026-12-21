import { useState } from 'react'
import type { AuthService, AuthUser } from '../lib/auth'
import type { Profile, ZipLookup } from '../lib/profile'
import { AccountForm } from './AccountForm'
import { ProfileForm } from './ProfileForm'

interface Props {
  profile: Profile
  user: AuthUser | null
  auth: AuthService
  lookupZip: ZipLookup
  onSave: (p: Profile) => void
  onClose: () => void
}

export function Settings({ profile, user, auth, lookupZip, onSave, onClose }: Props) {
  const [notice, setNotice] = useState<string | null>(null)

  return (
    <section className="detail" aria-label="Settings">
      <button className="detail__close" onClick={onClose} aria-label="Close settings">✕</button>
      <h2>Settings</h2>

      {auth.enabled && (
        <div className="account">
          <h3>Account</h3>
          {user ? (
            <div className="account__row">
              <span>Signed in as <strong>{user.email}</strong></span>
              <button type="button" className="link" onClick={() => void auth.signOut()}>Sign out</button>
            </div>
          ) : notice ? (
            <p className="notes">{notice}</p>
          ) : (
            <AccountForm
              auth={auth}
              lookupZip={lookupZip}
              initialMode="signin"
              initialProfile={profile}
              onSignedUp={(p, needsConfirmation) => {
                onSave(p)
                setNotice(needsConfirmation ? 'Check your email for a link to confirm your account, then sign in here.' : 'You’re signed up!')
              }}
              onSignedIn={() => setNotice('You’re signed in!')}
            />
          )}
        </div>
      )}

      <h3>Your family</h3>
      <p className="muted">{user ? 'Saved to your account.' : 'Saved on this device. Sign in to keep it with your account.'}</p>
      <ProfileForm key={`${profile.childName}|${profile.zip}`} initial={profile} lookupZip={lookupZip} submitLabel="Save" onSave={(p) => { onSave(p); onClose() }} />
    </section>
  )
}

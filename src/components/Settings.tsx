import type { Profile, ZipLookup } from '../lib/profile'
import { ProfileForm } from './ProfileForm'

interface Props {
  profile: Profile
  lookupZip: ZipLookup
  onSave: (p: Profile) => void
  onClose: () => void
}

export function Settings({ profile, lookupZip, onSave, onClose }: Props) {
  return (
    <section className="detail" aria-label="Settings">
      <button className="detail__close" onClick={onClose} aria-label="Close settings">✕</button>
      <h2>Settings</h2>
      <p className="muted">Saved on this device only for now.</p>
      <ProfileForm initial={profile} lookupZip={lookupZip} submitLabel="Save" onSave={onSave} />
    </section>
  )
}

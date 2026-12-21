import { EMPTY_PROFILE, type Profile, type ZipLookup } from '../lib/profile'
import { ProfileForm } from './ProfileForm'

interface Props {
  lookupZip: ZipLookup
  onDone: (p: Profile) => void
}

export function Welcome({ lookupZip, onDone }: Props) {
  return (
    <div className="welcome">
      <div className="welcome__card">
        <p className="wordmark">changy<span>.</span></p>
        <h1>Clean changing tables, wherever you are.</h1>
        <p className="muted">Tell us a little about your crew so we can make it yours. You can change this any time in Settings.</p>
        <ProfileForm initial={EMPTY_PROFILE} lookupZip={lookupZip} submitLabel="Let's go" onSave={onDone} />
        <button type="button" className="link welcome__skip" onClick={() => onDone(EMPTY_PROFILE)}>Skip for now</button>
      </div>
    </div>
  )
}

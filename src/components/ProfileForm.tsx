import { useState } from 'react'
import { cleanName, cleanZip, MAX_NAME_LENGTH, type Profile, type ZipLookup } from '../lib/profile'

interface Props {
  initial: Profile
  lookupZip: ZipLookup
  submitLabel: string
  onSave: (p: Profile) => void
}

/** Zip code + child's name, shared by the welcome screen and Settings. */
export function ProfileForm({ initial, lookupZip, submitLabel, onSave }: Props) {
  const [childName, setChildName] = useState(initial.childName)
  const [zip, setZip] = useState(initial.zip)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const name = cleanName(childName)
    const z = zip.trim() ? cleanZip(zip) : ''
    if (zip.trim() && !z) {
      setError('Enter a 5-digit US zip code, or leave it blank.')
      return
    }
    let zipCenter = z && z === initial.zip ? initial.zipCenter : undefined
    if (z && !zipCenter) {
      setSaving(true)
      try {
        zipCenter = (await lookupZip(z)) ?? undefined
        if (!zipCenter) {
          setError(`We couldn't find zip code ${z}. Check it and try again.`)
          setSaving(false)
          return
        }
      } catch {
        // Offline or the lookup service is down: keep the zip and look it up another time.
      }
      setSaving(false)
    }
    onSave({ childName: name, zip: z, zipCenter })
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="field">
        <span>Your little one's name</span>
        <input
          value={childName}
          maxLength={MAX_NAME_LENGTH}
          placeholder="e.g. Rocky"
          autoComplete="off"
          onChange={(e) => setChildName(e.target.value)}
        />
      </label>
      <label className="field">
        <span>Home zip code</span>
        <input
          value={zip}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="e.g. 75205"
          maxLength={10}
          onChange={(e) => setZip(e.target.value)}
        />
        <small className="hint">We start the map here when location is off.</small>
      </label>
      {error && <p className="warn" role="alert">{error}</p>}
      <button className="button" type="submit" disabled={saving}>{saving ? 'Finding your zip…' : submitLabel}</button>
    </form>
  )
}

import { useState } from 'react'
import { cleanName, loadKidName, MAX_NAME_LENGTH, saveKidName } from '../lib/kidName'

/** "Where can I change Rocky?" with the name editable in place and remembered on this device. */
export function KidHeadline() {
  const [name, setName] = useState(loadKidName)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)

  function save() {
    const clean = cleanName(draft)
    setName(clean)
    saveKidName(clean)
    setEditing(false)
  }

  if (editing) {
    return (
      <form
        className="kidname"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <label htmlFor="kid-name">Your little one's name</label>
        <div className="kidname__row">
          <input
            id="kid-name"
            autoFocus
            value={draft}
            maxLength={MAX_NAME_LENGTH}
            placeholder="e.g. Rocky"
            autoComplete="off"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setDraft(name)
                setEditing(false)
              }
            }}
          />
          <button type="submit" className="pill">Save</button>
        </div>
        <p className="hint">Only saved on this device. Leave it blank to go back to "this little one".</p>
      </form>
    )
  }

  return (
    <h1>
      Where can I change{' '}
      <button
        type="button"
        className="kidname__btn"
        aria-label={name ? `Change name, currently ${name}` : 'Add your little one’s name'}
        onClick={() => {
          setDraft(name)
          setEditing(true)
        }}
      >
        {name || 'this little one'}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 20h4L19 9l-4-4L4 16z" />
        </svg>
      </button>
      ?
    </h1>
  )
}

import { useState } from 'react'
import { CONTACT_MAX, FEEDBACK_MAX, type FeedbackInput } from '../data/store'

interface Props {
  onSend: (input: FeedbackInput) => Promise<void>
}

/** "What's working, what's not?" No account needed; contact info is optional. */
export function FeedbackForm({ onSend }: Props) {
  const [message, setMessage] = useState('')
  const [contact, setContact] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!message.trim()) {
      setError('Please write a little feedback first.')
      return
    }
    setSending(true)
    setError(null)
    try {
      await onSend({ message, contact: contact.trim() || undefined })
      setSent(true)
      setMessage('')
      setContact('')
    } catch {
      setError('Sorry, that didn’t send. Check your connection and try again.')
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <div role="status">
        <p className="notes">Thanks! Josh reads every one.</p>
        <button type="button" className="link" onClick={() => setSent(false)}>Send more feedback</button>
      </div>
    )
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="field">
        <span>What’s working, what’s not?</span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={FEEDBACK_MAX} rows={4} />
      </label>
      <label className="field">
        <span>Email or phone if you’d like a reply</span>
        <p className="hint muted">Optional</p>
        <input type="text" autoComplete="email" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={CONTACT_MAX} />
      </label>
      {error && <p className="warn" role="alert">{error}</p>}
      <button className="button" type="submit" disabled={sending}>{sending ? 'Sending…' : 'Send'}</button>
    </form>
  )
}

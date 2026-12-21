import { useState } from 'react'
import { isValidEmail, type AuthService } from '../lib/auth'

interface Props {
  auth: AuthService
  /** add: attach an email to this device's account. signin: get back into an account that has one. */
  mode: 'add' | 'signin'
}

function friendly(err: unknown, mode: Props['mode']): string {
  const msg = err instanceof Error ? err.message.toLowerCase() : ''
  if (msg.includes('rate limit') || msg.includes('security purposes')) return 'Too many tries. Wait a minute and try again.'
  if (mode === 'signin' && (msg.includes('signups not allowed') || msg.includes('not found')))
    return 'We couldn’t find an account with that email.'
  if (mode === 'add' && (msg.includes('already') || msg.includes('registered')))
    return 'That email already has an account. Use “Sign in with email” instead.'
  return 'Something went wrong. Check your connection and try again.'
}

/** No passwords: we email a link, and tapping it signs you in (or confirms the email). */
export function EmailLinkForm({ auth, mode }: Props) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.')
      return
    }
    setSending(true)
    setError(null)
    try {
      await (mode === 'add' ? auth.addEmail(email) : auth.sendSignInLink(email))
      setSentTo(email.trim())
    } catch (err) {
      setError(friendly(err, mode))
    } finally {
      setSending(false)
    }
  }

  if (sentTo) {
    return (
      <p className="notes" role="status">
        Check <strong>{sentTo}</strong> for a link from us and tap it on this phone.
        {mode === 'add' ? ' That saves your account so you can sign in on any device.' : ''}
      </p>
    )
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="field">
        <span>Email</span>
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </label>
      {error && <p className="warn" role="alert">{error}</p>}
      <button className="button" type="submit" disabled={sending}>
        {sending ? 'Sending…' : mode === 'add' ? 'Save my account' : 'Email me a sign-in link'}
      </button>
    </form>
  )
}

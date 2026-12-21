import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import { SupabaseAuth } from './supabase'

function fakeClient() {
  const signInAnonymously = vi.fn().mockResolvedValue({ data: { user: { id: 'u1', is_anonymous: true } }, error: null })
  const signInWithOtp = vi.fn().mockResolvedValue({ data: {}, error: null })
  const db = { auth: { signInAnonymously, signInWithOtp } } as unknown as SupabaseClient
  return { db, signInAnonymously, signInWithOtp }
}

const profile = { childName: 'Rocky', zip: '37902' }

describe('SupabaseAuth spam protection', () => {
  it('passes a fresh captcha token to anonymous sign-in and sign-in links', async () => {
    const { db, signInAnonymously, signInWithOtp } = fakeClient()
    let n = 0
    const getToken = vi.fn(async () => `token-${++n}`)
    const auth = new SupabaseAuth(db, getToken)

    await expect(auth.startAnonymous(profile)).resolves.toMatchObject({ id: 'u1', anonymous: true })
    expect(signInAnonymously.mock.calls[0][0].options).toMatchObject({ captchaToken: 'token-1', data: { child_name: 'Rocky' } })

    await auth.sendSignInLink(' a@b.co ')
    expect(signInWithOtp.mock.calls[0][0]).toMatchObject({ email: 'a@b.co', options: { captchaToken: 'token-2', shouldCreateUser: false } })
    expect(getToken).toHaveBeenCalledTimes(2)
  })

  it('sends no captcha token without a getter or when protection is off', async () => {
    const { db, signInAnonymously, signInWithOtp } = fakeClient()
    await new SupabaseAuth(db).startAnonymous(profile)
    await new SupabaseAuth(db).sendSignInLink('a@b.co')
    await new SupabaseAuth(db, async () => undefined).startAnonymous(profile)
    expect(signInAnonymously.mock.calls[0][0].options).not.toHaveProperty('captchaToken')
    expect(signInWithOtp.mock.calls[0][0].options).not.toHaveProperty('captchaToken')
    expect(signInAnonymously.mock.calls[1][0].options).not.toHaveProperty('captchaToken')
  })

  it('does not sign in when the bot check fails', async () => {
    const { db, signInAnonymously } = fakeClient()
    const auth = new SupabaseAuth(db, async () => { throw new Error('nope') })
    await expect(auth.startAnonymous(profile)).rejects.toThrow('nope')
    expect(signInAnonymously).not.toHaveBeenCalled()
  })
})

import { afterEach, describe, expect, it } from 'vitest'
import { getCaptchaToken } from './captcha'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  delete window.turnstile
})

describe('getCaptchaToken', () => {
  it('is off without a site key: no token and no script loaded', async () => {
    await expect(getCaptchaToken('')).resolves.toBeUndefined()
    await expect(getCaptchaToken()).resolves.toBeUndefined() // default config has no key
    expect(document.querySelector('script')).toBeNull()
  })

  it('renders one invisible widget and gets a fresh token per call', async () => {
    const calls: string[] = []
    let callback: ((t: string) => void) | undefined
    let n = 0
    window.turnstile = {
      render: (_el, opts) => {
        calls.push(`render:${opts.sitekey}:${opts.appearance}`)
        callback = opts.callback
        return 'w1'
      },
      execute: (id) => { calls.push(`execute:${id}`); queueMicrotask(() => callback?.(`tok-${++n}`)) },
      reset: (id) => { calls.push(`reset:${id}`) },
    }
    await expect(getCaptchaToken('site-key')).resolves.toBe('tok-1')
    await expect(getCaptchaToken('site-key')).resolves.toBe('tok-2')
    expect(calls).toEqual(['render:site-key:interaction-only', 'execute:w1', 'reset:w1', 'execute:w1'])
  })
})

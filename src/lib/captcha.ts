import { TURNSTILE_SITE_KEY } from '../config'

/**
 * Invisible bot check (Cloudflare Turnstile) for account sign-ins.
 * Off when no site key is configured: getCaptchaToken() then resolves to undefined
 * and nothing is loaded. Each token works once, so a fresh one is fetched per call.
 */

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const TIMEOUT_MS = 15_000
const FRIENDLY_ERROR = "We couldn't check that you're a real person. Check your connection and try again."

interface TurnstileOptions {
  sitekey: string
  execution: 'execute'
  appearance: 'interaction-only'
  callback: (token: string) => void
  'error-callback': () => boolean
  'expired-callback': () => void
  'timeout-callback': () => void
}

interface TurnstileApi {
  render(container: HTMLElement, options: TurnstileOptions): string | undefined
  execute(widgetId: string): void
  reset(widgetId: string): void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let scriptPromise: Promise<TurnstileApi> | null = null
let widgetId: string | undefined
let waiting: { resolve: (token: string) => void; reject: (err: Error) => void } | null = null
let queue: Promise<unknown> = Promise.resolve()

function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  scriptPromise ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.addEventListener('load', () => {
      if (window.turnstile) resolve(window.turnstile)
      else reject(new Error(FRIENDLY_ERROR))
    })
    script.addEventListener('error', () => {
      scriptPromise = null // let a later attempt retry
      script.remove()
      reject(new Error(FRIENDLY_ERROR))
    })
    document.head.appendChild(script)
  })
  return scriptPromise
}

function fail() {
  waiting?.reject(new Error(FRIENDLY_ERROR))
  waiting = null
}

async function fetchToken(siteKey: string): Promise<string> {
  const turnstile = await loadScript()
  return new Promise<string>((resolve, reject) => {
    const timer = setTimeout(fail, TIMEOUT_MS)
    waiting = {
      resolve: (token) => { clearTimeout(timer); resolve(token) },
      reject: (err) => { clearTimeout(timer); reject(err) },
    }
    try {
      if (widgetId === undefined) {
        const container = document.createElement('div')
        container.className = 'captcha'
        document.body.appendChild(container)
        widgetId = turnstile.render(container, {
          sitekey: siteKey,
          execution: 'execute',
          appearance: 'interaction-only', // only shows up if Cloudflare needs the parent to tap a box
          callback: (token) => {
            waiting?.resolve(token)
            waiting = null
          },
          'error-callback': () => {
            fail()
            return true
          },
          'expired-callback': () => {},
          'timeout-callback': fail,
        })
        if (widgetId === undefined) throw new Error(FRIENDLY_ERROR)
      } else {
        turnstile.reset(widgetId) // tokens are single-use
      }
      turnstile.execute(widgetId)
    } catch {
      fail()
    }
  })
}

/** A fresh Turnstile token, or undefined when spam protection is off (no site key). */
export function getCaptchaToken(siteKey: string = TURNSTILE_SITE_KEY): Promise<string | undefined> {
  if (!siteKey) return Promise.resolve(undefined)
  // One widget, one challenge at a time.
  const next = queue.then(() => fetchToken(siteKey))
  queue = next.catch(() => {})
  return next
}

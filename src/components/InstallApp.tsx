import { useEffect, useState } from 'react'

/** Chrome/Edge/Android fire this before showing their own install prompt. Not in TypeScript's DOM types yet. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true
}

function isIos(): boolean {
  const ua = navigator.userAgent
  // iPadOS 13+ says it's a Mac, but Macs have no touch screen.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}

/** "Add changy to your home screen": an Install button where the browser supports it, or steps for iPhone. */
export function InstallApp() {
  const [installed, setInstalled] = useState(isStandalone)
  const [ios] = useState(isIos)
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault() // Show our own button instead of the browser's mini bar.
      setPrompt(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setPrompt(null)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function install() {
    if (!prompt) return
    await prompt.prompt()
    const { outcome } = await prompt.userChoice
    setPrompt(null) // Each prompt can only be used once.
    if (outcome === 'accepted') setInstalled(true)
  }

  if (installed || (!prompt && !ios)) return null

  return (
    <div className="install">
      <h3>Add changy to your home screen</h3>
      {prompt ? (
        <>
          <p className="muted">Open it like an app, right from your home screen.</p>
          <button type="button" className="button" onClick={() => void install()}>Install app</button>
        </>
      ) : (
        <p className="notes">
          In Safari, tap <strong>Share</strong> (the square with an arrow), then <strong>Add to Home Screen</strong>.
        </p>
      )}
    </div>
  )
}

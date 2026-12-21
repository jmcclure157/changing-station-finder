import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InstallApp } from './InstallApp'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36'

describe('Add to home screen', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows Share → Add to Home Screen steps on iPhone', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
    render(<InstallApp />)
    expect(screen.getByRole('heading', { name: 'Add changy to your home screen' })).toBeInTheDocument()
    expect(screen.getByText(/Add to Home Screen/, { selector: 'strong' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument()
  })

  it('shows an Install button once the browser offers to install', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ANDROID)
    render(<InstallApp />)
    expect(screen.queryByRole('heading', { name: /home screen/ })).not.toBeInTheDocument()

    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: vi.fn().mockResolvedValue(undefined),
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    })
    act(() => { window.dispatchEvent(event) })
    expect(event.defaultPrevented).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Install app' }))
    expect(event.prompt).toHaveBeenCalled()
    await act(async () => { await event.userChoice })
    expect(screen.queryByRole('heading', { name: /home screen/ })).not.toBeInTheDocument()
  })

  it('stays hidden when already opened from the home screen', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true })
    try {
      render(<InstallApp />)
      expect(screen.queryByRole('heading', { name: /home screen/ })).not.toBeInTheDocument()
    } finally {
      delete (navigator as { standalone?: boolean }).standalone
    }
  })
})

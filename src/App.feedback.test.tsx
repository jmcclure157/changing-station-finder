import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { LocalStore } from './data/store'

describe('Send feedback in Settings', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('csf.profile.v1', JSON.stringify({ childName: '', zip: '' }))
  })

  const openSettings = (store = new LocalStore(localStorage)) => {
    render(<App store={store} loadNearby={vi.fn().mockResolvedValue([])} lookupZip={vi.fn()} searchPlaces={vi.fn().mockResolvedValue([])} />)
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    return store
  }

  it('saves feedback without an account and thanks the parent', async () => {
    openSettings()
    fireEvent.change(screen.getByLabelText(/What’s working, what’s not\?/), { target: { value: '  Love the map!  ' } })
    fireEvent.change(screen.getByLabelText(/Email or phone/), { target: { value: 'me@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Thanks! Josh reads every one.')).toBeInTheDocument()
    const saved = JSON.parse(localStorage.getItem('csf.feedback.v1')!)
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ message: 'Love the map!', contact: 'me@example.com' })
  })

  it('stores no contact when it is left blank, and asks for a message first', async () => {
    openSettings()
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('write a little feedback')
    fireEvent.change(screen.getByLabelText(/What’s working/), { target: { value: 'Add photos' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await screen.findByText('Thanks! Josh reads every one.')
    expect(JSON.parse(localStorage.getItem('csf.feedback.v1')!)[0]).toMatchObject({ message: 'Add photos', contact: null })
  })

  it('shows a friendly error when sending fails', async () => {
    const store = new LocalStore(localStorage)
    vi.spyOn(store, 'sendFeedback').mockRejectedValue(new Error('network down'))
    openSettings(store)
    fireEvent.change(screen.getByLabelText(/What’s working/), { target: { value: 'Hi' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('didn’t send')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled())
    expect(screen.getByLabelText(/What’s working/)).toHaveValue('Hi')
  })
})

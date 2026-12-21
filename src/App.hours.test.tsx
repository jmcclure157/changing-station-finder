import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { LocalStore } from './data/store'

describe('Open now in the app', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('csf.profile.v1', JSON.stringify({ childName: '', zip: '' }))
  })

  it('shows saved hours for built-in places and filters by Open now', async () => {
    render(
      <App
        store={new LocalStore(localStorage)}
        loadNearby={vi.fn().mockResolvedValue([])}
        lookupZip={vi.fn()}
        searchPlaces={vi.fn().mockResolvedValue([])}
        loadHoursFile={vi.fn().mockResolvedValue({ 'known-taverna-knox': '24/7' })}
      />,
    )
    expect(await screen.findByText(/Open now · Open 24 hours today/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Open now'), { target: { value: 'open' } })
    expect(screen.getAllByRole('button', { name: /Taverna/ }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Sadelle/ })).not.toBeInTheDocument()
  })
})

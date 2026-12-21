import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { LocalStore } from './data/store'
import type { Station } from './types'

const springfield = { lat: 37.2153, lng: -93.2981 }
const local: Station = { id: 'osm-node-1', name: 'Springfield Mall', address: '', ...springfield, placeType: 'mall', locations: [], source: 'osm', createdAt: '' }

describe('Only nearby places are listed', () => {
  beforeEach(() => localStorage.clear())

  it("doesn't show Dallas places to a parent in Missouri, and retries a zip saved without a centre", async () => {
    localStorage.setItem('csf.profile.v1', JSON.stringify({ childName: '', zip: '65801' }))
    const lookupZip = vi.fn().mockResolvedValue(springfield)
    const loadNearby = vi.fn().mockResolvedValue([local])
    render(<App store={new LocalStore(localStorage)} loadNearby={loadNearby} lookupZip={lookupZip} searchPlaces={vi.fn().mockResolvedValue([])} loadHoursFile={vi.fn().mockResolvedValue({})} />)
    await waitFor(() => expect(loadNearby).toHaveBeenCalledWith(springfield))
    expect((await screen.findAllByRole('button', { name: /Springfield Mall/ })).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Taverna/ })).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('csf.profile.v1') ?? '{}').zipCenter).toEqual(springfield)
  })
})

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { LocalStore } from './data/store'
import { applyChecks } from './lib/filter'
import type { Station } from './types'

const base: Station = { id: 'a', name: 'A', address: '', lat: 32.8, lng: -96.8, placeType: 'store', locations: [], source: 'osm', createdAt: '', likely: true }

describe('Is there a changing table here?', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('csf.profile.v1', JSON.stringify({ childName: '', zip: '' }))
  })

  it('confirms with yes answers and hides with a no majority', () => {
    const [yes] = applyChecks([base], new Map([['a', { stationId: 'a', yes: 2, no: 1 }]]))
    expect(yes).toMatchObject({ confirmedBy: 2, likely: undefined })
    const [no] = applyChecks([base], new Map([['a', { stationId: 'a', yes: 1, no: 2 }]]))
    expect(no.hasTable).toBe(false)
  })

  it('keeps one answer per place on this device', async () => {
    const store = new LocalStore(localStorage)
    await store.addCheck('a', true)
    await store.addCheck('a', false)
    expect(await store.listChecks()).toEqual([{ stationId: 'a', yes: 0, no: 1 }])
  })

  it('shows found-online places with their source and records a one-tap answer', async () => {
    const store = new LocalStore(localStorage)
    render(
      <App store={store} loadNearby={vi.fn().mockResolvedValue([])} lookupZip={vi.fn()} searchPlaces={vi.fn().mockResolvedValue([])}
        loadHoursFile={vi.fn().mockResolvedValue({})} loadSeeds={vi.fn().mockResolvedValue({ 'web-northpark-center': [32.8686, -96.7737] })} />,
    )
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value: 'NorthPark' } })
    const card = (await screen.findAllByRole('button', { name: /NorthPark Center/ })).find((b) => b.classList.contains('card'))!
    expect(card).toHaveTextContent('Found online')
    fireEvent.click(card)
    expect(screen.getByRole('link', { name: 'source' })).toHaveAttribute('href', 'https://dfwchild.com/nursing-nooks/')
    const group = screen.getByRole('group', { name: 'Is there a changing table here?' })
    fireEvent.click(within(group).getByRole('button', { name: 'Yes' }))
    await waitFor(() => expect(within(group).getByText(/1 parent said yes · 0 said no/)).toBeInTheDocument())
    expect(within(group).getByRole('button', { name: 'Yes' })).toHaveAttribute('aria-pressed', 'true')
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { PlaceResult } from './data/search'
import { LocalStore } from './data/store'

const lookupZip = vi.fn().mockResolvedValue({ lat: 32.83, lng: -96.8 })
const loadNearby = vi.fn().mockResolvedValue([])

const newPlace: PlaceResult = {
  id: 'osm-node-77', name: 'Corner Bistro', address: '1 Elm St, Dallas', lat: 32.81, lng: -96.8, placeType: 'restaurant',
}
const tavernaHit: PlaceResult = {
  id: 'osm-node-99', name: 'Taverna Pizzeria', address: '3312 Knox St', lat: 32.82408, lng: -96.79071, placeType: 'restaurant',
}

describe('Business search', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('csf.profile.v1', JSON.stringify({ childName: '', zip: '' }))
  })

  const renderApp = (results: PlaceResult[]) => {
    const search = vi.fn().mockResolvedValue(results)
    render(<App store={new LocalStore(localStorage)} loadNearby={loadNearby} lookupZip={lookupZip} searchPlaces={search} />)
    return search
  }

  const type = (text: string) =>
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value: text } })

  it('finds a new business and pre-fills the add form', async () => {
    const search = renderApp([newPlace])
    type('corner')
    fireEvent.click(await screen.findByRole('button', { name: /Corner Bistro/ }))
    expect(search).toHaveBeenCalledWith('corner', expect.any(Object), expect.any(AbortSignal))
    expect(screen.getByRole('heading', { name: 'Corner Bistro' })).toBeInTheDocument()
    expect(screen.getByText(/No parent has said yet/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Add what you know' }))
    expect(screen.getByPlaceholderText('Place name')).toHaveValue('Corner Bistro')
    expect(screen.getByPlaceholderText('Address (optional)')).toHaveValue('1 Elm St, Dallas')
    expect(screen.getByText(/Location set/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'No changing table' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save station' }))
    expect(await screen.findByRole('heading', { name: 'Corner Bistro' })).toBeInTheDocument()
    const saved = JSON.parse(localStorage.getItem('csf.stations.v1') ?? '[]')
    expect(saved).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Corner Bistro', hasTable: false })]))
  })

  it('leaves out businesses that are already listed', async () => {
    renderApp([tavernaHit, newPlace])
    type('taverna')
    expect(await screen.findByRole('button', { name: /Corner Bistro/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Taverna Pizzeria/ })).not.toBeInTheDocument()
  })

  it('waits for at least 3 letters and says when nothing is found', async () => {
    const search = renderApp([])
    type('ta')
    await new Promise((r) => setTimeout(r, 450))
    expect(search).not.toHaveBeenCalled()
    type('zzzz')
    expect(await screen.findByText(/No other places found/)).toBeInTheDocument()
  })
})

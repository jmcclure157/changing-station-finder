import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { LocalStore } from './data/store'
import type { Station } from './types'

const osmPlace: Station = {
  id: 'osm-node-1', name: 'Mall Family Room', address: '', lat: 32.83, lng: -96.79,
  placeType: 'mall', locations: ['family'], source: 'osm', createdAt: '',
}

const lookupZip = vi.fn().mockResolvedValue({ lat: 32.83, lng: -96.8 })

describe('App', () => {
  beforeEach(() => {
    localStorage.clear()
    // Most tests start past the welcome screen.
    localStorage.setItem('csf.profile.v1', JSON.stringify({ childName: '', zip: '' }))
  })

  const renderApp = (loadNearby = vi.fn().mockResolvedValue([osmPlace])) => {
    render(<App store={new LocalStore(localStorage)} loadNearby={loadNearby} lookupZip={lookupZip} searchPlaces={vi.fn().mockResolvedValue([])} />)
    return loadNearby
  }

  it('asks for the zip code and child name on first visit', async () => {
    localStorage.clear()
    renderApp()
    fireEvent.change(screen.getByPlaceholderText('e.g. Rocky'), { target: { value: 'Rocky' } })
    fireEvent.change(screen.getByLabelText(/Home zip code/), { target: { value: '75205' } })
    fireEvent.click(screen.getByRole('button', { name: "Let's go" }))
    expect(await screen.findByRole('heading', { name: 'Where can I change Rocky?' })).toBeInTheDocument()
    expect(lookupZip).toHaveBeenCalledWith('75205')
    expect(JSON.parse(localStorage.getItem('csf.profile.v1')!)).toMatchObject({ childName: 'Rocky', zip: '75205' })
  })

  it('rejects a bad zip code', async () => {
    localStorage.clear()
    renderApp()
    fireEvent.change(screen.getByLabelText(/Home zip code/), { target: { value: '123' } })
    fireEvent.click(screen.getByRole('button', { name: "Let's go" }))
    expect(await screen.findByRole('alert')).toHaveTextContent('5-digit')
  })

  it('lets you skip the welcome screen and change the name later in Settings', async () => {
    localStorage.clear()
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }))
    expect(await screen.findByRole('heading', { name: 'Where can I change this little one?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.change(screen.getByPlaceholderText('e.g. Rocky'), { target: { value: 'Rocky' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('heading', { name: 'Where can I change Rocky?' })).toBeInTheDocument()
  })

  it('shows known places plus OpenStreetMap results', async () => {
    const load = renderApp()
    expect(await screen.findByText('Mall Family Room')).toBeInTheDocument()
    expect(screen.getByText('Taverna')).toBeInTheDocument()
    expect(screen.queryByText('Las Palmas')).not.toBeInTheDocument()
    expect(load).toHaveBeenCalled()
  })

  it('finds a place with no changing table by search', async () => {
    renderApp()
    await screen.findByText('Taverna')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'las palmas' } })
    fireEvent.click(screen.getByText('Las Palmas'))
    expect(await screen.findByText(/No changing table here/)).toBeInTheDocument()
  })

  it('opens a station and posts a two-part diaper review', async () => {
    renderApp()
    fireEvent.click(await screen.findByText('Taverna'))
    expect(screen.getByRole('button', { name: 'Tap both diaper ratings' })).toBeDisabled()
    fireEvent.click(screen.getByRole('radio', { name: 'Baby friendliness: 4 diapers' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Cleanliness: 5 diapers' }))
    fireEvent.change(screen.getByPlaceholderText(/How was it/), { target: { value: 'Very clean today' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post review' }))
    await waitFor(() => expect(screen.getByText('Very clean today')).toBeInTheDocument())
    expect(screen.getByText('From 1 review')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Baby friendliness 4 out of 5 diapers' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Cleanliness 5 out of 5 diapers' })).toBeInTheDocument()
  })

  it('still works when OpenStreetMap is unreachable', async () => {
    renderApp(vi.fn().mockRejectedValue(new Error('offline')))
    expect(await screen.findByText(/OpenStreetMap’s free servers are busy/)).toBeInTheDocument()
    expect(screen.getByText('Taverna')).toBeInTheDocument()
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { LocalStore } from './data/store'
import { fakeAuth } from './test/fakeAuth'
import type { DataStore } from './data/store'

const lookupZip = vi.fn().mockResolvedValue({ lat: 32.83, lng: -96.8 })
const loadNearby = vi.fn().mockResolvedValue([])

const renderApp = (store: DataStore = new LocalStore(localStorage), auth?: ReturnType<typeof fakeAuth>) =>
  render(<App store={store} loadNearby={loadNearby} lookupZip={lookupZip} auth={auth} searchPlaces={vi.fn().mockResolvedValue([])} />)

const reports = () => JSON.parse(localStorage.getItem('csf.reports.v1') ?? '[]')

describe('Reporting a problem', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('csf.profile.v1', JSON.stringify({ childName: '', zip: '' }))
  })

  it('reports a place with a reason and note', async () => {
    renderApp()
    fireEvent.click(await screen.findByText('Taverna'))
    fireEvent.click(screen.getByRole('button', { name: 'Report a problem' }))
    expect(screen.getByRole('button', { name: 'Pick a reason' })).toBeDisabled()
    fireEvent.click(screen.getByRole('radio', { name: 'Changing table is gone or broken' }))
    fireEvent.change(screen.getByLabelText(/Anything else/), { target: { value: '  Removed in the remodel  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Thanks! We’ll take a look.')).toBeInTheDocument()
    expect(reports()).toEqual([
      expect.objectContaining({ stationId: 'known-taverna-knox', reason: 'table_gone', note: 'Removed in the remodel' }),
    ])
    expect(reports()[0].reviewId).toBeUndefined()
  })

  it('reports a review as inappropriate after a one-tap confirm', async () => {
    const store = new LocalStore(localStorage)
    const review = await store.addReview({ stationId: 'known-taverna-knox', cleanliness: 3, working: true, comment: 'Rude words' })
    renderApp(store)
    fireEvent.click(await screen.findByText('Taverna'))
    await screen.findByText('Rude words')
    fireEvent.click(screen.getByRole('button', { name: 'Report' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(reports()).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Report' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, report it' }))
    expect(await screen.findByText(/Reported\. Thanks!/)).toBeInTheDocument()
    expect(reports()).toEqual([
      expect.objectContaining({ stationId: 'known-taverna-knox', reviewId: review.id, reason: 'inappropriate' }),
    ])
  })

  it('shows a friendly error when the report can’t be sent', async () => {
    const store = new LocalStore(localStorage)
    store.addReport = vi.fn().mockRejectedValue(new Error('offline'))
    renderApp(store)
    fireEvent.click(await screen.findByText('Taverna'))
    fireEvent.click(screen.getByRole('button', { name: 'Report a problem' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Duplicate place' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t send your report')
  })

  it('quietly makes an account before the first report', async () => {
    const auth = fakeAuth()
    renderApp(new LocalStore(localStorage), auth)
    fireEvent.click(await screen.findByText('Taverna'))
    fireEvent.click(screen.getByRole('button', { name: 'Report a problem' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Wrong info (name, address, restroom)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Thanks! We’ll take a look.')).toBeInTheDocument()
    expect(auth.startAnonymous).toHaveBeenCalledTimes(1)
  })
})

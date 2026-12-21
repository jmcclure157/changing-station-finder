import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { PlaceResult } from '../data/search'
import { AddStationForm } from './AddStationForm'

const near = { lat: 32.82, lng: -96.79 }
const wf = (id: string, address: string, lat: number): PlaceResult => ({ id, name: 'Whole Foods Market', address, lat, lng: -96.79, placeType: 'store' })
const far = wf('osm-node-1', '100 Far Rd, Austin', 30.27)
const close = wf('osm-node-2', '2218 Lower Greenville Ave, Dallas', 32.83)
const mid = wf('osm-node-3', '11661 Preston Rd, Dallas', 32.91)

describe('AddStationForm nearby matches', () => {
  it('lists nearby matches closest first and fills in the one chosen', async () => {
    const search = vi.fn().mockResolvedValue([far, mid, close])
    const onPickPlace = vi.fn()
    render(<AddStationForm picked={null} near={near} search={search} onPickPlace={onPickPlace} onCancel={() => {}} onSave={async () => {}} />)

    fireEvent.change(screen.getByLabelText('Place name'), { target: { value: 'whole foods' } })
    const list = await screen.findByRole('list', { name: 'Nearby matches' })
    const items = within(list).getAllByRole('button')
    expect(items).toHaveLength(2) // Austin is too far to be the one you're in
    expect(items[0]).toHaveTextContent('Lower Greenville')
    expect(items[0]).toHaveTextContent('0.7 mi')
    expect(search).toHaveBeenCalledWith('whole foods', near, expect.any(AbortSignal))

    fireEvent.click(items[0])
    expect(screen.getByLabelText('Place name')).toHaveValue('Whole Foods Market')
    expect(screen.getByPlaceholderText('Address (optional)')).toHaveValue('2218 Lower Greenville Ave, Dallas')
    expect(screen.getByLabelText('Place type')).toHaveValue('store')
    expect(onPickPlace).toHaveBeenCalledWith({ lat: 32.83, lng: -96.79 })
    expect(screen.queryByRole('list', { name: 'Nearby matches' })).not.toBeInTheDocument()
  })

  it('still works by hand when search fails', async () => {
    const search = vi.fn().mockRejectedValue(new Error('down'))
    render(<AddStationForm picked={null} near={near} search={search} onCancel={() => {}} onSave={async () => {}} />)
    fireEvent.change(screen.getByLabelText('Place name'), { target: { value: 'whole foods' } })
    await vi.waitFor(() => expect(search).toHaveBeenCalled())
    expect(screen.queryByRole('list', { name: 'Nearby matches' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Place name')).toHaveValue('whole foods')
  })
})

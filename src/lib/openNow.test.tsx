import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AddStationForm } from '../components/AddStationForm'
import { mergeStations, parseOverpass } from '../data/osm'
import type { Station } from '../types'
import { buildViews, DEFAULT_FILTERS } from './filter'

const base: Station = { id: 'a', name: 'Cafe A', address: '', lat: 32.8, lng: -96.8, placeType: 'cafe', locations: [], source: 'user', createdAt: '' }
const monday10am = new Date(2026, 11, 21, 10)

describe('Open now', () => {
  it('keeps only places whose hours say open', () => {
    const open = { ...base, id: 'open', hours: 'Mo-Fr 08:00-20:00' }
    const closed = { ...base, id: 'closed', hours: 'Mo-Fr 12:00-20:00' }
    const unknown = { ...base, id: 'unknown' }
    const ids = (openNow: boolean) =>
      buildViews([open, closed, unknown], [], { ...DEFAULT_FILTERS, openNow }, null, monday10am).map((v) => v.station.id)
    expect(ids(false)).toHaveLength(3)
    expect(ids(true)).toEqual(['open'])
  })

  it('reads hours from OpenStreetMap and shares them with a known place at the same spot', () => {
    const [osm] = parseOverpass({ elements: [{ type: 'node', id: 1, lat: 32.8, lon: -96.8, tags: { name: 'Cafe A', opening_hours: '24/7' } }] })
    expect(osm.hours).toBe('24/7')
    const merged = mergeStations([{ ...base, source: 'known' }], [], [osm])
    expect(merged).toHaveLength(1)
    expect(merged[0].hours).toBe('24/7')
  })

  it('looks up hours for a chosen business and saves them', async () => {
    const place = { id: 'osm-node-5', name: 'Whole Foods Market', address: '2218 Lower Greenville Ave', lat: 32.81, lng: -96.77, placeType: 'store' as const }
    const lookupHours = vi.fn().mockResolvedValue('Mo-Su 07:00-22:00')
    const onSave = vi.fn().mockResolvedValue(undefined)
    render(
      <AddStationForm picked={{ lat: 32.81, lng: -96.77 }} near={{ lat: 32.8, lng: -96.78 }} search={vi.fn().mockResolvedValue([place])}
        lookupHours={lookupHours} onCancel={() => {}} onSave={onSave} />,
    )
    fireEvent.change(screen.getByLabelText('Place name'), { target: { value: 'whole' } })
    fireEvent.click(within(await screen.findByRole('list', { name: 'Nearby matches' })).getByRole('button'))
    expect(await screen.findByText(/Today 7am–10pm/)).toBeInTheDocument()
    expect(lookupHours).toHaveBeenCalledWith('osm-node-5')
    fireEvent.click(screen.getByRole('checkbox', { name: /Women/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save station' }))
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ hours: 'Mo-Su 07:00-22:00' })))
  })
})

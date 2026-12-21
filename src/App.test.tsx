import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { LocalStore } from './data/store'

describe('App', () => {
  beforeEach(() => localStorage.clear())

  it('lists stations, opens one, and posts a review', async () => {
    render(<App store={new LocalStore(localStorage)} />)
    const card = await screen.findByText('Lakeview Coffee (sample)')
    fireEvent.click(card)
    expect(await screen.findByText(/cleanliness from 1 review/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: '5 stars' }))
    fireEvent.change(screen.getByPlaceholderText(/How was it/), { target: { value: 'Very clean today' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post review' }))

    await waitFor(() => expect(screen.getByText('Very clean today')).toBeInTheDocument())
    expect(screen.getByText(/4 cleanliness from 2 reviews/)).toBeInTheDocument()
  })

  it('filters the list by search', async () => {
    render(<App store={new LocalStore(localStorage)} />)
    await screen.findByText('Lakeview Coffee (sample)')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'mall' } })
    expect(screen.queryByText('Lakeview Coffee (sample)')).not.toBeInTheDocument()
    expect(screen.getByText('Market Square Mall (sample)')).toBeInTheDocument()
  })
})

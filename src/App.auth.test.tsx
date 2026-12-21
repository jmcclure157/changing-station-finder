import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { LocalStore } from './data/store'
import { fakeAuth } from './test/fakeAuth'

const lookupZip = vi.fn().mockResolvedValue({ lat: 32.83, lng: -96.8 })
const loadNearby = vi.fn().mockResolvedValue([])

const renderApp = (auth: ReturnType<typeof fakeAuth>) =>
  render(<App store={new LocalStore(localStorage)} loadNearby={loadNearby} lookupZip={lookupZip} auth={auth} searchPlaces={vi.fn().mockResolvedValue([])} />)

const fill = (label: RegExp | string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('App with accounts', () => {
  beforeEach(() => localStorage.clear())

  it('signs up with email, password, child name and zip', async () => {
    const auth = fakeAuth()
    renderApp(auth)
    fill('Email', 'parent@example.com')
    fill(/^Password/, 'supersecret')
    fill("Your little one's name", 'Rocky')
    fill(/Home zip code/, '75205')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('heading', { name: 'Where can I change Rocky?' })).toBeInTheDocument()
    expect(auth.signUp).toHaveBeenCalledWith(expect.objectContaining({
      email: 'parent@example.com',
      profile: { childName: 'Rocky', zip: '75205', zipCenter: { lat: 32.83, lng: -96.8 } },
    }))
  })

  it('asks new users to confirm their email when required', async () => {
    renderApp(fakeAuth({ confirmEmail: true }))
    fill('Email', 'parent@example.com')
    fill(/^Password/, 'supersecret')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
  })

  it('checks email and password before sending', async () => {
    const auth = fakeAuth()
    renderApp(auth)
    fill('Email', 'not-an-email')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('valid email')
    fill('Email', 'parent@example.com')
    fill(/^Password/, 'short')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('at least 8')
    expect(auth.signUp).not.toHaveBeenCalled()
  })

  it('signs in and loads the profile from the account', async () => {
    renderApp(fakeAuth({ profile: { childName: 'Rocky', zip: '75205' } }))
    fireEvent.click(screen.getByRole('tab', { name: 'Sign in' }))
    fill('Email', 'parent@example.com')
    fill(/^Password/, 'wrong')
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('don’t match')
    fill(/^Password/, 'correct-horse')
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('heading', { name: 'Where can I change Rocky?' })).toBeInTheDocument()
  })

  it('asks browsers to sign in before reviewing', async () => {
    renderApp(fakeAuth())
    fireEvent.click(screen.getByRole('button', { name: 'Just browse for now' }))
    fireEvent.click(await screen.findByText('Taverna'))
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to review' }))
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Sign in' })).toHaveAttribute('aria-selected', 'true')
  })

  it('shows the signed-in account in Settings and saves profile changes to it', async () => {
    const auth = fakeAuth({ user: { id: 'u1', email: 'parent@example.com' }, profile: { childName: 'Rocky', zip: '' } })
    renderApp(auth)
    expect(await screen.findByRole('heading', { name: 'Where can I change Rocky?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByText('parent@example.com')).toBeInTheDocument()
    fill("Your little one's name", 'Rocky Jr')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('heading', { name: 'Where can I change Rocky Jr?' })).toBeInTheDocument()
    expect(auth.saveProfile).toHaveBeenCalledWith({ id: 'u1', email: 'parent@example.com' }, expect.objectContaining({ childName: 'Rocky Jr' }))
  })
})

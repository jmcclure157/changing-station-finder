import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { LocalStore } from './data/store'
import { fakeAuth } from './test/fakeAuth'

const lookupZip = vi.fn().mockResolvedValue({ lat: 32.83, lng: -96.8 })
const loadNearby = vi.fn().mockResolvedValue([])

const renderApp = (auth: ReturnType<typeof fakeAuth>) =>
  render(<App store={new LocalStore(localStorage)} loadNearby={loadNearby} lookupZip={lookupZip} auth={auth} searchPlaces={vi.fn().mockResolvedValue([])} />)

const onPhone = (childName: string, zip = '') => localStorage.setItem('csf.profile.v1', JSON.stringify({ childName, zip }))

const fill = (label: RegExp | string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

async function review() {
  fireEvent.click(await screen.findByText('Taverna'))
  fireEvent.click(screen.getByRole('radio', { name: 'Baby friendliness: 4 diapers' }))
  fireEvent.click(screen.getByRole('radio', { name: 'Cleanliness: 5 diapers' }))
  fireEvent.click(screen.getByRole('button', { name: 'Post review' }))
}

describe('App with accounts', () => {
  beforeEach(() => localStorage.clear())

  it('starts with just a name and zip, no email or password', async () => {
    const auth = fakeAuth()
    renderApp(auth)
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Password/)).not.toBeInTheDocument()
    fill("Your little one's name", 'Rocky')
    fill(/Home zip code/, '75205')
    fireEvent.click(screen.getByRole('button', { name: "Let's go" }))
    expect(await screen.findByRole('heading', { name: 'Where can I change Rocky?' })).toBeInTheDocument()
    // No account until they add something.
    expect(auth.startAnonymous).not.toHaveBeenCalled()
  })

  it('quietly makes an account the first time a parent reviews', async () => {
    const auth = fakeAuth()
    renderApp(auth)
    fill("Your little one's name", 'Rocky')
    fireEvent.click(screen.getByRole('button', { name: "Let's go" }))
    await review()
    await waitFor(() => expect(JSON.parse(localStorage.getItem('csf.reviews.v1') ?? '[]')).toHaveLength(1))
    expect(auth.startAnonymous).toHaveBeenCalledTimes(1)
    expect(auth.startAnonymous).toHaveBeenCalledWith(expect.objectContaining({ childName: 'Rocky' }))
    expect(screen.queryByRole('button', { name: /Sign in to review/ })).not.toBeInTheDocument()
  })

  it('shows an error instead of saving when an account can’t be made', async () => {
    renderApp(fakeAuth({ failAnonymous: true }))
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }))
    await review()
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('csf.reviews.v1') ?? '[]')).toHaveLength(0)
  })

  it('lets a parent optionally add an email in Settings', async () => {
    onPhone('Rocky')
    const auth = fakeAuth({ user: { id: 'anon1', email: null, anonymous: true }, profile: { childName: '', zip: '' } })
    renderApp(auth)
    expect(await screen.findByRole('heading', { name: 'Where can I change Rocky?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fill('Email', 'taken@example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Save my account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('already has an account')
    fill('Email', 'parent@example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Save my account' }))
    expect(await screen.findByRole('status')).toHaveTextContent('parent@example.com')
    expect(auth.addEmail).toHaveBeenCalledWith('parent@example.com')
  })

  it('signs back in with an emailed link, no password', async () => {
    const auth = fakeAuth()
    renderApp(auth)
    fireEvent.click(screen.getByRole('button', { name: /Sign in with email/ }))
    fill('Email', 'nobody@example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t find an account')
    fill('Email', 'parent@example.com')
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }))
    expect(await screen.findByRole('status')).toHaveTextContent('parent@example.com')
  })

  it('shows a saved account in Settings and saves profile changes to it', async () => {
    onPhone('Rocky')
    const auth = fakeAuth({ user: { id: 'u1', email: 'parent@example.com', anonymous: false }, profile: { childName: '', zip: '' } })
    renderApp(auth)
    expect(await screen.findByRole('heading', { name: 'Where can I change Rocky?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByText('parent@example.com')).toBeInTheDocument()
    fill("Your little one's name", 'Rocky Jr')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('heading', { name: 'Where can I change Rocky Jr?' })).toBeInTheDocument()
    expect(auth.saveProfile).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1' }), expect.objectContaining({ childName: 'Rocky Jr' }))
  })

  it('keeps the child’s name on the phone and out of the account', async () => {
    const auth = fakeAuth()
    renderApp(auth)
    fill("Your little one's name", 'Rocky')
    fill(/Home zip code/, '75205')
    fireEvent.click(screen.getByRole('button', { name: "Let's go" }))
    await review()
    await waitFor(() => expect(auth.startAnonymous).toHaveBeenCalledTimes(1))
    // Signing in loads the account profile, which has the zip but no name.
    expect(auth.stored()).toMatchObject({ childName: '', zip: '75205' })
    await waitFor(() => expect(auth.stored()).not.toBeNull())
    await new Promise((r) => setTimeout(r, 0))
    expect(JSON.parse(localStorage.getItem('csf.profile.v1') ?? '{}')).toMatchObject({ childName: 'Rocky', zip: '75205' })
  })

  it('loading the account profile takes its zip but never replaces the name on this phone', async () => {
    onPhone('Rocky', '10001')
    const auth = fakeAuth({ user: { id: 'u1', email: 'parent@example.com', anonymous: false }, profile: { childName: 'Someone else', zip: '75205' } })
    renderApp(auth)
    await waitFor(() => expect(JSON.parse(localStorage.getItem('csf.profile.v1') ?? '{}')).toMatchObject({ zip: '75205' }))
    expect(JSON.parse(localStorage.getItem('csf.profile.v1') ?? '{}')).toMatchObject({ childName: 'Rocky' })
    expect(await screen.findByRole('heading', { name: 'Where can I change Rocky?' })).toBeInTheDocument()
  })
})

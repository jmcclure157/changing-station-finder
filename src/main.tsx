import 'leaflet/dist/leaflet.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config'
import { LocalStore, type DataStore } from './data/store'
import { makeClient, SupabaseAuth, SupabaseStore } from './data/supabase'
import { NoAuth, type AuthService } from './lib/auth'
import { getCaptchaToken } from './lib/captcha'
import './index.css'

let store: DataStore
let auth: AuthService
if (SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY) {
  const db = makeClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
  store = new SupabaseStore(db)
  auth = new SupabaseAuth(db, () => getCaptchaToken())
} else {
  store = new LocalStore()
  auth = NoAuth
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} auth={auth} />
  </StrictMode>,
)

// Offline app shell and "Add to Home Screen" support. Only in real builds, so local development never gets stuck on old files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Not fatal: the site still works, just not offline.
    })
  })
}

import 'leaflet/dist/leaflet.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { LocalStore } from './data/store'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={new LocalStore()} />
  </StrictMode>,
)

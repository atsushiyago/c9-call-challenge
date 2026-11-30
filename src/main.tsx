import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './challenge.css'
import App from './Game.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

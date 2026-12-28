import '@fontsource-variable/jost'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CraftPage } from './CraftPage'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CraftPage />
  </StrictMode>,
)

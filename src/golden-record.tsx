import '@fontsource-variable/jost'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RecordPage } from './RecordPage'
import './index.css'
import './record.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RecordPage />
  </StrictMode>,
)

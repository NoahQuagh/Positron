import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@shared/style/studio/root.css';
import '@shared/style/studio/btn.css';
import '@shared/style/studio/diagramCard.css'
import './index.css';
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

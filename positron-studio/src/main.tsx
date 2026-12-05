import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@shared/assets/css/root.css';
import '@shared/assets/css/btn.css';
import './index.css';
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

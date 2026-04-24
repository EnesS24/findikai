import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'
import { LangProvider } from './LangContext.jsx'

// Service Worker Kaydı (PWA)
const updateSW = registerSW({
  onNeedRefresh() {
    if (confirm("Yeni bir güncelleme var. Yenilemek ister misiniz?")) {
      updateSW(true)
    }
  },
  onOfflineReady() {
    console.log("Uygulama artık çevrimdışı çalışabilir!")
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LangProvider>
      <App />
    </LangProvider>
  </StrictMode>,
)

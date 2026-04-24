import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useLang } from '../LangContext'

export default function Navbar() {
  const location      = useLocation()
  const { lang, setLang, t } = useLang()
  const [deferredPrompt, setDeferredPrompt] = useState(null)

  useEffect(() => {
    // Tarayıcının yükleme isteğini yakala
    const handler = (e) => {
      console.log("PWA yükleme isteği yakalandı!");
      e.preventDefault()
      setDeferredPrompt(e)
    }
    
    window.addEventListener('beforeinstallprompt', handler)
    
    // Eğer uygulama zaten "standalone" (uygulama gibi) açıldıysa butonu gösterme
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setDeferredPrompt(null)
    }

    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setDeferredPrompt(null)
    }
  }

  const links = [
    { to: '/',          label: t('nav_home') },
    { to: '/analyze',   label: t('nav_analyze') },
    { to: '/dashboard', label: t('nav_dashboard') },
  ]

  return (
    <nav className="bg-white/70 backdrop-blur-md shadow-sm border-b border-gray-200/50 sticky top-0 z-50 transition-all">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 transition-transform hover:scale-105 duration-300">
          <span className="text-2xl drop-shadow-sm">🌰</span>
          <span className="font-extrabold text-xl bg-clip-text text-transparent bg-gradient-to-r from-green-700 to-emerald-500">
            FındıkAI
          </span>
        </Link>

        <div className="flex items-center gap-1">
          {links.map(link => (
            <Link
              key={link.to}
              to={link.to}
              className={`px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                location.pathname === link.to
                  ? 'bg-green-100 text-green-700'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {link.label}
            </Link>
          ))}

          {/* Dil Değiştirici */}
          <button
            onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')}
            className="ml-2 px-3 py-1.5 rounded-xl border-2 border-green-200 text-green-700 font-bold text-sm
                       bg-white hover:bg-green-50 transition-all hover:border-green-400 hover:scale-105
                       flex items-center gap-1 shadow-sm"
            title={lang === 'tr' ? 'Switch to English' : "Türkçe'ye geç"}
          >
            {lang === 'tr' ? '🇬🇧 EN' : '🇹🇷 TR'}
          </button>

          {/* PWA Yükle Butonu */}
          {deferredPrompt && (
            <button
              onClick={handleInstall}
              className="ml-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 
                         text-white font-bold text-sm shadow-md hover:scale-105 transition-all
                         flex items-center gap-1 animate-pulse"
            >
              📱 {t('nav_install') || 'İndir'}
            </button>
          )}
        </div>
      </div>
    </nav>
  )
}

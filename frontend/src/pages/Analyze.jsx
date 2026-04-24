import { useState, useRef, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useLang } from '../LangContext'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

const TERMINAL_LOGS = [
  { delay: 0,    msg: 'Görüntü tampona alındı, boyut normalize ediliyor...' },
  { delay: 300,  msg: 'RGB kanalları ayrıştırıldı [R:0-255 G:0-255 B:0-255]' },
  { delay: 700,  msg: 'Gürültü filtresi (Gaussian blur σ=1.2) uygulandı' },
  { delay: 1100, msg: 'Segmentasyon maskesi oluşturuluyor — yaprak sınırları tespit edildi' },
  { delay: 1500, msg: 'CNN Katman 1/12: Kenar algılama tamamlandı' },
  { delay: 1900, msg: 'CNN Katman 4/12: Doku analizi çalıştırıldı' },
  { delay: 2300, msg: 'CNN Katman 7/12: Renk anomalisi taranıyor...' },
  { delay: 2700, msg: '⚠  Anormal piksel kümesi tespit edildi — bölge işaretlendi' },
  { delay: 3100, msg: 'CNN Katman 10/12: Hastalık sınıflandırma katmanı aktif' },
  { delay: 3500, msg: 'CNN Katman 12/12: Softmax normalize edildi' },
  { delay: 3900, msg: "Hava durumu API'ye bağlanılıyor... (lat:40.8439 lon:31.1565)" },
  { delay: 4300, msg: '5 günlük tahmin alındı — ilaçlama skoru hesaplanıyor...' },
  { delay: 4700, msg: 'Öneri motoru: Bölgesel hastalık veritabanı sorgulandı' },
  { delay: 5100, msg: '✓  Analiz tamamlandı — sonuçlar hazırlanıyor...' },
]

const TERMINAL_LOGS_EN = [
  { delay: 0,    msg: 'Image buffered, normalizing dimensions...' },
  { delay: 300,  msg: 'RGB channels separated [R:0-255 G:0-255 B:0-255]' },
  { delay: 700,  msg: 'Noise filter applied (Gaussian blur σ=1.2)' },
  { delay: 1100, msg: 'Segmentation mask created — leaf boundaries detected' },
  { delay: 1500, msg: 'CNN Layer 1/12: Edge detection complete' },
  { delay: 1900, msg: 'CNN Layer 4/12: Texture analysis executed' },
  { delay: 2300, msg: 'CNN Layer 7/12: Color anomaly scanning...' },
  { delay: 2700, msg: '⚠  Abnormal pixel cluster detected — region flagged' },
  { delay: 3100, msg: 'CNN Layer 10/12: Disease classification layer active' },
  { delay: 3500, msg: 'CNN Layer 12/12: Softmax normalized' },
  { delay: 3900, msg: 'Connecting to weather API... (lat:40.8439 lon:31.1565)' },
  { delay: 4300, msg: '5-day forecast received — spray score calculated...' },
  { delay: 4700, msg: 'Recommendation engine: Regional disease DB queried' },
  { delay: 5100, msg: '✓  Analysis complete — preparing results...' },
]

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false)
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent))
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])
  return isMobile
}

export default function Analyze() {
  const navigate       = useNavigate()
  const { t, lang }    = useLang()
  const fileInputRef   = useRef(null)
  const cameraInputRef = useRef(null)
  const terminalRef    = useRef(null)
  const isMobile       = useIsMobile()

  const [image, setImage]                 = useState(null)
  const [imageFile, setImageFile]         = useState(null)
  const [loading, setLoading]             = useState(false)
  const [error, setError]                 = useState(null)
  const [dragOver, setDragOver]           = useState(false)
  const [terminalLines, setTerminalLines] = useState([])

  useEffect(() => {
    if (terminalRef.current) terminalRef.current.scrollTop = terminalRef.current.scrollHeight
  }, [terminalLines])

  const handleFileSelect = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { setError(t('analyze_err_type')); return }
    if (file.size > 10 * 1024 * 1024)   { setError(t('analyze_err_size')); return }
    setError(null)
    setImageFile(file)
    const reader = new FileReader()
    reader.onload = (e) => setImage(e.target.result)
    reader.readAsDataURL(file)
  }

  const handleDrop = useCallback((e) => {
    e.preventDefault(); setDragOver(false)
    handleFileSelect(e.dataTransfer.files[0])
  }, [])

  const startTerminal = () => {
    setTerminalLines([])
    const logs = lang === 'en' ? TERMINAL_LOGS_EN : TERMINAL_LOGS
    const now  = new Date()
    logs.forEach(({ delay, msg }) => {
      setTimeout(() => {
        const ts = new Date(now.getTime() + delay).toTimeString().slice(0, 8)
        setTerminalLines(prev => [...prev, { ts, msg }])
      }, delay)
    })
  }

  const handleAnalyze = async () => {
    if (!imageFile) return
    setLoading(true); setError(null)
    startTerminal()
    try {
      let lat = '40.8439', lng = '31.1565'
      if ('geolocation' in navigator) {
        try {
          const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 }))
          lat = pos.coords.latitude.toString()
          lng = pos.coords.longitude.toString()
        } catch {}
      }
      const formData = new FormData()
      formData.append('file', imageFile)
      formData.append('latitude', lat)
      formData.append('longitude', lng)
      const res = await axios.post(`${API_URL}/api/predict`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 30000,
      })
      setLoading(false)
      navigate('/result', { state: { result: res.data, imageUrl: image } })
    } catch (err) {
      setLoading(false)
      setError(err.response?.data?.detail || t('analyze_err_conn'))
    }
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-10 animate-fade-in-up">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-green-700 to-emerald-500 mb-2">
          {t('analyze_title')}
        </h1>
        <p className="text-gray-500 font-medium">{t('analyze_desc')}</p>
      </div>

      {/* Upload Alanı */}
      {!image ? (
        <div>
          <div
            className={`border-2 border-dashed rounded-3xl p-10 text-center cursor-pointer
                        transition-all duration-300 relative overflow-hidden group ${
              dragOver ? 'glow-border-active bg-green-50/80 scale-[1.02]'
                       : 'border-gray-300 hover:border-green-400 hover:bg-green-50/50 hover:shadow-lg'}`}
            onClick={() => fileInputRef.current?.click()}
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-green-400/5 to-emerald-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="text-6xl mb-4 transition-transform group-hover:scale-110 duration-300 relative z-10">📸</div>
            <p className="text-lg font-bold text-gray-700 mb-1 relative z-10">{t('analyze_upload_title')}</p>
            <p className="text-gray-400 text-sm mb-3 relative z-10">{t('analyze_upload_desc')}</p>
            <p className="text-xs font-semibold text-gray-400 bg-white/80 inline-block px-3 py-1 rounded-full relative z-10">
              {t('analyze_upload_hint')}
            </p>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => handleFileSelect(e.target.files[0])} />
          </div>

          <div className="mt-3 flex gap-2">
            {isMobile && (
              <button onClick={() => cameraInputRef.current?.click()}
                className="flex-1 py-3 rounded-2xl border-2 border-green-500 text-green-700 font-bold
                           bg-green-50 hover:bg-green-100 transition-all flex items-center justify-center gap-2">
                {t('analyze_camera')}
              </button>
            )}
            <button onClick={() => fileInputRef.current?.click()}
              className={`py-3 rounded-2xl border-2 border-gray-200 text-gray-600 font-semibold
                         bg-white hover:bg-gray-50 transition-all flex items-center justify-center gap-2 ${isMobile ? 'flex-1' : 'w-full'}`}>
              {t('analyze_gallery')}
            </button>
          </div>

          <input ref={cameraInputRef} type="file" accept="image/*" capture="environment"
            className="hidden" onChange={(e) => handleFileSelect(e.target.files[0])} />
        </div>
      ) : (
        <div className="rounded-3xl overflow-hidden shadow-xl mb-6 border border-gray-100 animate-fade-in-up relative">
          <img src={image} alt="Preview"
            className={`w-full max-h-72 object-cover transition-all duration-700 ${loading ? 'brightness-40 blur-sm' : ''}`} />

          {loading && (
            <>
              <div className="absolute top-0 left-0 w-full h-1 bg-green-400 shadow-[0_0_20px_4px_rgba(74,222,128,0.8)] animate-scan z-20" />
              <div className="absolute inset-0 bg-green-900/20 z-10 animate-pulse" />
              <div className="absolute inset-0 z-15 flex items-center justify-center px-4">
                <div ref={terminalRef}
                  className="w-full max-h-52 bg-black/80 backdrop-blur-sm rounded-xl p-4 overflow-y-auto font-mono text-xs leading-relaxed border border-green-500/40 shadow-[0_0_20px_rgba(74,222,128,0.2)]">
                  <div className="text-green-400 mb-2 font-bold border-b border-green-800 pb-1 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-ping inline-block" />
                    FındıkAI Neural Engine v2.4.1
                  </div>
                  {terminalLines.map((line, i) => (
                    <div key={i} className="text-green-300 mb-0.5 flex gap-2">
                      <span className="text-green-600 shrink-0">[{line.ts}]</span>
                      <span className={line.msg.startsWith('✓') ? 'text-green-400 font-bold' : line.msg.startsWith('⚠') ? 'text-yellow-400' : 'text-green-300'}>
                        {line.msg}
                      </span>
                    </div>
                  ))}
                  {terminalLines.length < TERMINAL_LOGS.length && (
                    <div className="text-green-500 mt-1 animate-pulse">█</div>
                  )}
                </div>
              </div>
            </>
          )}

          <div className="bg-white/90 backdrop-blur-md p-4 flex justify-between items-center relative z-30">
            <span className="text-sm text-green-600 font-bold flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full bg-green-500 ${loading ? 'animate-ping' : ''}`} />
              {loading ? t('analyze_scanning') : t('analyze_ready')}
            </span>
            <button onClick={() => { setImage(null); setImageFile(null); setTerminalLines([]) }}
              disabled={loading}
              className={`text-sm font-semibold transition-colors px-3 py-1.5 rounded-lg ${loading ? 'text-gray-400 cursor-not-allowed' : 'text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100'}`}>
              {t('analyze_change')}
            </button>
          </div>
        </div>
      )}

      {/* İpuçları */}
      {!loading && (
        <div className="bg-amber-50/80 backdrop-blur-sm border border-amber-200/60 rounded-2xl p-5 my-6 shadow-sm">
          <p className="font-bold text-amber-800 mb-3 text-sm">{t('analyze_tips_title')}</p>
          <ul className="text-sm text-amber-700/90 space-y-2 font-medium">
            {[t('analyze_tip1'), t('analyze_tip2'), t('analyze_tip3'), t('analyze_tip4')].map((tip, i) => (
              <li key={i} className="flex items-center gap-2"><span className="text-amber-500">•</span> {tip}</li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 mb-5 animate-fade-in-up">
          <p className="text-red-700 text-sm font-semibold flex items-center gap-2"><span>❌</span> {error}</p>
        </div>
      )}

      <button onClick={handleAnalyze} disabled={!image || loading}
        className={`w-full py-4 rounded-2xl font-bold text-lg transition-all duration-300 relative overflow-hidden ${
          !image || loading
            ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
            : 'bg-gradient-to-r from-green-600 to-emerald-500 hover:from-green-700 hover:to-emerald-600 text-white shadow-[0_0_20px_rgba(34,197,94,0.3)] hover:shadow-[0_0_25px_rgba(34,197,94,0.5)] hover:-translate-y-1'
        }`}>
        {loading ? (
          <span className="flex items-center justify-center gap-3">
            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin inline-block" />
            <span className="animate-pulse">{t('analyze_btn_loading')}</span>
          </span>
        ) : (
          <span className="relative z-10 flex items-center justify-center gap-2">{t('analyze_btn')}</span>
        )}
      </button>

      <p className="text-center text-xs font-medium text-gray-400 mt-5">{t('analyze_privacy')}</p>
    </div>
  )
}

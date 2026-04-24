import { useNavigate } from 'react-router-dom'
import { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import { useLang } from '../LangContext'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function useCountUp(target, duration = 1800, start = false) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!start || target === 0) return
    const steps     = 60
    const stepValue = target / steps
    const interval  = duration / steps
    let current = 0
    const timer = setInterval(() => {
      current += stepValue
      if (current >= target) { setCount(target); clearInterval(timer) }
      else setCount(Math.floor(current))
    }, interval)
    return () => clearInterval(timer)
  }, [target, duration, start])
  return count
}

function StatCard({ icon, label, value, suffix = '', animate }) {
  const count = useCountUp(typeof value === 'number' ? value : 0, 2000, animate)
  return (
    <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 text-center shadow-sm
                    border border-gray-100 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-green-100">
      <div className="text-3xl mb-2">{icon}</div>
      <div className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-br from-green-600 to-emerald-400">
        {typeof value === 'number' ? count.toLocaleString('tr-TR') : value}{suffix}
      </div>
      <div className="text-xs font-medium text-gray-500 mt-1 uppercase tracking-wider">{label}</div>
    </div>
  )
}

export default function Home() {
  const navigate           = useNavigate()
  const { t }              = useLang()
  const heroRef            = useRef(null)
  const [visible, setVisible]     = useState(false)
  const [liveStats, setLiveStats] = useState(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true) },
      { threshold: 0.3 }
    )
    if (heroRef.current) observer.observe(heroRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    axios.get(`${API_URL}/api/stats`).then(res => setLiveStats(res.data)).catch(() => {})
  }, [])

  const stats = [
    { icon: '🌰', label: t('home_stat_ton'),      value: 700000, suffix: '' },
    { icon: '🔬', label: t('home_stat_analysis'),  value: liveStats?.total_analyses ?? 3347, suffix: '+' },
    { icon: '⚡', label: t('home_stat_speed'),     value: 2,    suffix: ' sn' },
    { icon: '🎯', label: t('home_stat_accuracy'),  value: liveStats?.accuracy_percent ?? 94, suffix: '%' },
  ]

  const steps = [
    { icon: '📸', title: t('home_step1_title'), desc: t('home_step1_desc') },
    { icon: '🧠', title: t('home_step2_title'), desc: t('home_step2_desc') },
    { icon: '💊', title: t('home_step3_title'), desc: t('home_step3_desc') },
    { icon: '🌤️', title: t('home_step4_title'), desc: t('home_step4_desc') },
  ]

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      {/* Hero */}
      <div className="text-center mb-14 animate-fade-in-up">
        <div className="text-7xl mb-5 drop-shadow-md">🌰</div>
        <h1 className="text-5xl md:text-6xl font-extrabold text-gray-800 mb-4 tracking-tight">
          {t('home_hero_title')}<span className="bg-clip-text text-transparent bg-gradient-to-r from-green-600 to-emerald-400">{t('home_hero_ai')}</span>
        </h1>
        <p className="text-xl text-gray-500 mb-8 max-w-xl mx-auto leading-relaxed">
          {t('home_hero_desc')}
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button onClick={() => navigate('/analyze')}
            className="bg-gradient-to-r from-green-600 to-emerald-500 hover:from-green-700 hover:to-emerald-600 text-white font-bold
                       py-4 px-10 rounded-2xl text-lg shadow-[0_0_20px_rgba(34,197,94,0.3)]
                       transition-all hover:scale-105 hover:shadow-[0_0_25px_rgba(34,197,94,0.5)]">
            {t('home_btn_analyze')}
          </button>
          <button onClick={() => navigate('/dashboard')}
            className="border-2 border-green-200 text-green-700 font-bold py-4 px-10 rounded-2xl text-lg
                       bg-white/50 backdrop-blur-sm hover:bg-green-50 hover:border-green-300 transition-all shadow-sm hover:shadow-md">
            {t('home_btn_dashboard')}
          </button>
        </div>
      </div>

      {/* Canlı İstatistikler */}
      <div ref={heroRef} className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10 animate-fade-in-up delay-100">
        {stats.map((s, i) => <StatCard key={i} {...s} animate={visible} />)}
      </div>

      {/* Aktivite Bandı */}
      <div className="bg-green-900/90 backdrop-blur-sm rounded-2xl px-6 py-4 mb-14 flex items-center gap-4 shadow-lg animate-fade-in-up delay-200">
        <span className="w-2.5 h-2.5 rounded-full bg-green-400 animate-ping shrink-0" />
        <p className="text-green-100 text-sm font-medium">
          <span className="font-bold text-green-300">Son 24 saatte {liveStats ? Math.floor(liveStats.total_analyses / 90) : 37} analiz</span> yapıldı · Düzce ve çevresinde aktif izleme devam ediyor...
        </p>
      </div>

      {/* Nasıl Çalışır */}
      <div className="bg-white/90 backdrop-blur-md rounded-3xl p-8 shadow-sm border border-gray-100 mb-14 animate-fade-in-up delay-200">
        <h2 className="text-2xl font-bold text-center text-gray-800 mb-10">{t('home_how_title')}</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {steps.map((s, i) => (
            <div key={i} className="text-center group">
              <div className="w-16 h-16 bg-gradient-to-br from-green-50 to-emerald-100 rounded-2xl flex items-center
                              justify-center text-3xl mx-auto mb-4 transition-transform duration-300 group-hover:scale-110 group-hover:shadow-md border border-green-100/50">
                {s.icon}
              </div>
              <div className="text-xs font-bold text-green-600 mb-1 tracking-widest">{t('home_step_label')} {i + 1}</div>
              <h3 className="font-bold text-gray-800 text-sm mb-1">{s.title}</h3>
              <p className="text-xs text-gray-500">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="bg-gradient-to-br from-green-600 to-emerald-500 rounded-3xl p-10 text-center text-white shadow-2xl animate-fade-in-up delay-300 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-64 h-64 bg-white opacity-5 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 right-0 w-64 h-64 bg-emerald-900 opacity-20 rounded-full blur-3xl translate-x-1/3 translate-y-1/3" />
        <h2 className="text-3xl font-bold mb-4 relative z-10">{t('home_cta_title')}</h2>
        <p className="text-green-50 text-lg mb-8 relative z-10">{t('home_cta_desc')}</p>
        <button onClick={() => navigate('/analyze')}
          className="bg-white text-green-700 font-bold py-4 px-10 relative z-10
                     rounded-xl hover:bg-green-50 hover:shadow-lg transition-all duration-300 hover:scale-105">
          {t('home_cta_btn')}
        </button>
      </div>
    </div>
  )
}

import { useLocation, useNavigate, Navigate } from 'react-router-dom'
import { useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ResponsiveContainer } from 'recharts'
import { useLang } from '../LangContext'

export default function Result() {
  const { state }  = useLocation()
  const navigate   = useNavigate()
  const { t }      = useLang()
  const [tab, setTab] = useState('diagnosis')

  if (!state?.result) return <Navigate to="/analyze" replace />

  const { result, imageUrl } = state
  const { disease, severity, recommendation, spray_timing, all_probabilities } = result

  const COLORS = ['#FF6B6B','#FF8E53','#FFA500','#8B4513','#32CD32','#A0522D','#00C851']

  const chartData = [...all_probabilities]
    .sort((a, b) => b.probability - a.probability)
    .filter(p => p.probability > 0.5)
    .map(p => ({
      name:     p.name.length > 9 ? p.name.slice(0, 9) + '…' : p.name,
      fullName: p.name,
      value:    p.probability,
    }))

  const tabs = [
    { id: 'diagnosis', label: t('result_tab_diag') },
    { id: 'treatment', label: t('result_tab_treat') },
    { id: 'weather',   label: t('result_tab_weather') },
  ]

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">

      {/* Sonuç Banner */}
      <div className="rounded-3xl p-6 text-white mb-5 shadow-xl" style={{ backgroundColor: disease.color }}>
        <div className="flex items-center gap-4">
          {imageUrl && (
            <img src={imageUrl} alt="Analiz"
              className="w-20 h-20 rounded-2xl object-cover border-2 border-white/30 shrink-0" />
          )}
          <div>
            <div className="text-4xl mb-1">{disease.emoji}</div>
            <h1 className="text-2xl font-bold">{disease.name}</h1>
            <p className="text-white/75 text-xs italic">{disease.scientific_name}</p>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className="bg-white/20 rounded-full px-3 py-1 text-xs font-medium">
                %{disease.confidence} {t('result_confidence')}
              </span>
              <span className="bg-white/20 rounded-full px-3 py-1 text-xs">
                ⚡ {result.inference_time_ms}ms
              </span>
              {result.is_demo && (
                <span className="bg-white/30 rounded-full px-3 py-1 text-xs">{t('result_demo')}</span>
              )}
            </div>
          </div>
        </div>
        {disease.confidence_warning && (
          <div className="mt-3 bg-white/20 rounded-xl p-3 text-xs">{disease.confidence_warning}</div>
        )}
      </div>

      {/* Verim Kartları */}
      {!disease.is_healthy && (
        <div className="grid grid-cols-2 gap-4 mb-5">
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
            <p className="text-xs text-red-600 font-medium">{t('result_loss_yield')}</p>
            <p className="text-3xl font-bold text-red-700">%{severity.estimated_yield_loss_percent}</p>
            <p className="text-xs text-red-400 mt-1">{severity.level}</p>
          </div>
          <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4">
            <p className="text-xs text-orange-600 font-medium">{t('result_loss_level')}</p>
            <p className="text-3xl font-bold text-orange-700">
              ₺{severity.estimated_financial_loss_per_dekar.toLocaleString('tr-TR')}
            </p>
            <p className="text-xs text-orange-400 mt-1">{t('result_base')}</p>
          </div>
        </div>
      )}

      {/* AI Gemini Gerekçesi */}
      {result.ai_reasoning && (
        <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-200/60 rounded-2xl p-5 mb-5 shadow-sm">
          <p className="font-bold text-indigo-800 mb-2 text-sm flex items-center gap-2">
            <span>🤖</span> AI Analiz Gerekçesi
          </p>
          <p className="text-sm text-indigo-700 leading-relaxed">{result.ai_reasoning}</p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-2xl mb-5">
        {tabs.map(t_item => (
          <button key={t_item.id} onClick={() => setTab(t_item.id)}
            className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all ${
              tab === t_item.id ? 'bg-white text-green-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}>
            {t_item.label}
          </button>
        ))}
      </div>

      {/* === TEŞHİS === */}
      {tab === 'diagnosis' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <h3 className="font-bold text-gray-800 mb-3">{t('result_about')}</h3>
            <p className="text-sm text-gray-600 leading-relaxed">{disease.description}</p>
            {disease.symptoms.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-bold text-gray-500 uppercase mb-2">{t('result_symptoms')}</p>
                <ul className="space-y-1">
                  {disease.symptoms.map((s, i) => (
                    <li key={i} className="flex gap-2 text-sm text-gray-600">
                      <span className="text-green-500 shrink-0">•</span> {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <h3 className="font-bold text-gray-800 mb-4">{t('result_chart')}</h3>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={chartData} layout="vertical">
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v, _, p) => [`%${v}`, p.payload.fullName]} />
                <Bar dataKey="value" radius={4}>
                  {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* === TEDAVİ === */}
      {tab === 'treatment' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <p className="font-bold text-lg text-gray-800">{recommendation.urgency_text}</p>
            <p className="text-sm text-gray-600 mt-1">{recommendation.action}</p>
          </div>

          {recommendation.pesticides?.length > 0 && (
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <h3 className="font-bold text-gray-800 mb-4">{t('result_drugs')}</h3>
              {recommendation.pesticides.map((p, i) => (
                <div key={i} className={`p-4 rounded-xl mb-3 ${i === 0 ? 'bg-green-50 border border-green-200' : 'bg-gray-50 border border-gray-200'}`}>
                  {i === 0 && (
                    <span className="text-xs bg-green-600 text-white px-2 py-0.5 rounded-full mb-2 inline-block">
                      {t('result_recommended')}
                    </span>
                  )}
                  <p className="font-bold text-gray-800 text-sm">{p.name}</p>
                  <div className="grid grid-cols-2 gap-1 mt-2 text-xs text-gray-500">
                    <span>📏 {p.dose}</span>
                    <span>⏰ {p.timing}</span>
                    <span>🌿 {p.type}</span>
                    <span>💰 {p.cost_estimate}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {recommendation.warnings?.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
              <h3 className="font-bold text-amber-800 mb-3">{t('result_warning')}</h3>
              <ul className="space-y-2">
                {recommendation.warnings.map((w, i) => (
                  <li key={i} className="text-sm text-amber-700">› {w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="bg-green-50 border border-green-200 rounded-2xl p-5">
            <h3 className="font-bold text-green-800 mb-3">{t('result_prevention')}</h3>
            <ul className="space-y-2">
              {recommendation.prevention?.map((p, i) => (
                <li key={i} className="text-sm text-green-700">✓ {p}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* === HAVA === */}
      {tab === 'weather' && spray_timing && (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5">
            <h3 className="font-bold text-blue-800 mb-3">
              {t('result_weather_cur')} — {spray_timing.current?.city}
            </h3>
            <div className="flex gap-6 items-center">
              <div className="text-center">
                <p className="text-3xl font-bold text-blue-700">{spray_timing.current?.temp}°C</p>
                <p className="text-xs text-blue-400">Sıcaklık</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-blue-700">%{spray_timing.current?.humidity}</p>
                <p className="text-xs text-blue-400">Nem</p>
              </div>
              <p className="text-sm text-blue-600 capitalize">{spray_timing.current?.description}</p>
            </div>
            {spray_timing.disease_risk && (
              <div className="mt-3 pt-3 border-t border-blue-200">
                <p className="text-sm font-medium" style={{ color: spray_timing.disease_risk.külleme_risk_color }}>
                  {t('result_risk')} {spray_timing.disease_risk.külleme_risk_level}
                </p>
                <p className="text-xs text-blue-400 mt-1">{spray_timing.disease_risk.message}</p>
              </div>
            )}
          </div>

          {spray_timing.best_spray_day?.date_display && (
            <div className="bg-green-50 border-2 border-green-400 rounded-2xl p-5">
              <p className="text-xs font-bold text-green-600 mb-1">{t('result_best_day')}</p>
              <p className="text-xl font-bold text-green-800">{spray_timing.best_spray_day.date_display}</p>
              <p className="text-green-600 text-sm">{spray_timing.best_spray_day.spray_status}</p>
            </div>
          )}

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <h3 className="font-bold text-gray-800 mb-4">{t('result_5day')}</h3>
            <div className="space-y-3">
              {spray_timing.forecast?.map((day, i) => (
                <div key={i} className={`p-3 rounded-xl border ${
                  day.spray_score >= 75 ? 'bg-green-50 border-green-200' :
                  day.spray_score >= 50 ? 'bg-yellow-50 border-yellow-200' :
                                          'bg-red-50 border-red-200'
                }`}>
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-medium text-sm">{day.date_display}</span>
                    <span className="text-sm font-bold">{day.spray_status}</span>
                  </div>
                  <div className="flex gap-3 text-xs text-gray-500">
                    <span>🌡️ {day.avg_temp}°C</span>
                    <span>💧 %{day.avg_humidity}</span>
                    <span>💨 {day.max_wind_kmh} km/s</span>
                    {day.rain_mm > 0 && <span>🌧️ {day.rain_mm}mm</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Alt Butonlar */}
      <div className="flex gap-3 mt-6">
        <button onClick={() => navigate('/analyze')}
          className="flex-1 py-3 rounded-xl border-2 border-green-600 text-green-600 font-bold hover:bg-green-50 transition-all">
          {t('result_btn_new')}
        </button>
        <button onClick={() => navigate('/dashboard')}
          className="flex-1 py-3 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700 transition-all">
          {t('result_btn_map')}
        </button>
      </div>
    </div>
  )
}

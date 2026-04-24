import { useState, useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import axios from 'axios'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useLang } from '../LangContext'

import markerIcon   from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({ iconUrl: markerIcon, shadowUrl: markerShadow })

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

const SEVERITY_RADIUS = { yüksek: 10, orta: 7, düşük: 5, yok: 4 }

const LEGEND = [
  { color: '#FF6B6B', labelTr: 'Külleme',           labelEn: 'Powdery Mildew' },
  { color: '#FF8E53', labelTr: 'Dal Kanseri',        labelEn: 'Branch Canker' },
  { color: '#FFA500', labelTr: 'Bakteriyel Yanıklık',labelEn: 'Bacterial Blight' },
  { color: '#8B4513', labelTr: 'Fındık Kurdu',       labelEn: 'Hazelnut Weevil' },
  { color: '#32CD32', labelTr: 'Yeşil Kokarca',      labelEn: 'Green Stink Bug' },
  { color: '#00C851', labelTr: 'Sağlıklı',           labelEn: 'Healthy' },
]

export default function Dashboard() {
  const { t, lang }              = useLang()
  const [reports, setReports]    = useState([])
  const [stats, setStats]        = useState(null)
  const [loading, setLoading]    = useState(true)

  useEffect(() => {
    axios.get(`${API_URL}/api/map/reports`)
      .then(res => { setReports(res.data.reports); setStats(res.data.stats) })
      .catch(err => console.error('Harita verisi alınamadı:', err))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">{t('dash_title')}</h1>

      {/* İstatistikler */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: t('dash_total'),   value: stats.total_reports,    icon: '🔬' },
            { label: t('dash_healthy'), value: stats.healthy,          icon: '✅' },
            { label: t('dash_sick'),    value: stats.diseased,         icon: '⚠️' },
            { label: t('dash_common'),  value: stats.most_common_name, icon: '📊' },
          ].map((s, i) => (
            <div key={i} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 transition-all hover:-translate-y-1 hover:shadow-md">
              <div className="text-2xl mb-1">{s.icon}</div>
              <div className="text-2xl font-bold text-gray-800">{s.value}</div>
              <div className="text-xs text-gray-500 mt-1">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Harita */}
      <div className="bg-white rounded-3xl overflow-hidden shadow-lg border border-gray-200 mb-6" style={{ height: 480 }}>
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <p className="text-gray-400">{t('dash_loading')}</p>
          </div>
        ) : (
          <MapContainer center={[40.8439, 31.1565]} zoom={10}
            style={{ height: '100%', width: '100%' }} scrollWheelZoom={true}>
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution="© OpenStreetMap contributors"
            />
            {reports.map(r => (
              <CircleMarker key={r.id} center={[r.lat, r.lon]}
                radius={SEVERITY_RADIUS[r.severity] || 5}
                fillColor={r.color} color={r.color}
                weight={1} opacity={0.85} fillOpacity={0.6}>
                <Popup>
                  <div className="text-sm">
                    <p className="font-bold">{r.disease_name}</p>
                    <p className="text-gray-500 text-xs">{r.village}</p>
                    <p className="text-gray-400 text-xs mt-1">{r.date}</p>
                    <span className={`inline-block mt-2 px-2 py-0.5 rounded-full text-xs ${
                      r.severity === 'yüksek' ? 'bg-red-100 text-red-700' :
                      r.severity === 'orta'   ? 'bg-yellow-100 text-yellow-700' :
                                                'bg-green-100 text-green-700'
                    }`}>
                      {r.severity} risk
                    </span>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        )}
      </div>

      {/* Lejant */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
        <p className="font-semibold text-gray-700 mb-3 text-sm">{t('dash_legend')}</p>
        <div className="flex flex-wrap gap-4">
          {LEGEND.map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
              <span className="text-xs text-gray-600">
                {lang === 'en' ? item.labelEn : item.labelTr}
              </span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-3">{t('dash_circle')}</p>
      </div>
    </div>
  )
}

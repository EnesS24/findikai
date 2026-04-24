import httpx
import os
from datetime import datetime

OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY", "")


async def get_spray_timing(lat: float, lon: float) -> dict:
    """Hava durumuna göre ilaçlama takvimi oluştur"""

    if not OPENWEATHER_API_KEY or OPENWEATHER_API_KEY == "":
        return get_demo_weather()

    try:
        url = "https://api.openweathermap.org/data/2.5/forecast"
        params = {
            "lat": lat,
            "lon": lon,
            "appid": OPENWEATHER_API_KEY,
            "units": "metric",
            "lang": "tr",
            "cnt": 40
        }

        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(url, params=params)

        if response.status_code != 200:
            return get_demo_weather()

        data = response.json()
        return process_weather_data(data)

    except Exception as e:
        print(f"Hava durumu API hatası: {e}")
        return get_demo_weather()


def process_weather_data(data: dict) -> dict:
    """API'den gelen veriyi işle"""
    daily = {}

    for item in data.get('list', []):
        date = datetime.fromtimestamp(item['dt']).strftime('%Y-%m-%d')
        if date not in daily:
            daily[date] = {
                'date': date,
                'date_display': format_date(date),
                'temps': [],
                'humidity': [],
                'wind': [],
                'rain': 0.0,
                'desc': []
            }
        daily[date]['temps'].append(item['main']['temp'])
        daily[date]['humidity'].append(item['main']['humidity'])
        daily[date]['wind'].append(item['wind']['speed'])
        daily[date]['desc'].append(item['weather'][0]['description'])
        if 'rain' in item:
            daily[date]['rain'] += item['rain'].get('3h', 0)

    forecast = []
    for date, d in list(daily.items())[:5]:
        avg_temp = sum(d['temps']) / len(d['temps'])
        avg_hum = sum(d['humidity']) / len(d['humidity'])
        max_wind = max(d['wind'])
        rain = d['rain']

        score, status, reasons = calculate_spray_score(
            avg_temp, avg_hum, max_wind, rain
        )

        forecast.append({
            'date': date,
            'date_display': d['date_display'],
            'avg_temp': round(avg_temp, 1),
            'avg_humidity': round(avg_hum),
            'max_wind_kmh': round(max_wind * 3.6, 1),
            'rain_mm': round(rain, 1),
            'spray_score': score,
            'spray_status': status,
            'reasons': reasons,
            'conditions': d['desc'][0] if d['desc'] else ''
        })

    best_day = max(forecast, key=lambda x: x['spray_score']) if forecast else {}

    current = data['list'][0] if data.get('list') else {}
    cur_temp = current.get('main', {}).get('temp', 20)
    cur_hum = current.get('main', {}).get('humidity', 65)

    return {
        "current": {
            "temp": round(cur_temp, 1),
            "humidity": int(cur_hum),
            "description": current.get('weather', [{}])[0].get('description', ''),
            "city": data.get('city', {}).get('name', 'Düzce')
        },
        "forecast": forecast,
        "best_spray_day": best_day,
        "disease_risk": calculate_disease_risk(cur_temp, cur_hum)
    }


def calculate_spray_score(temp, humidity, wind_ms, rain_mm):
    """İlaçlama uygunluk skoru (0-100)"""
    score = 100
    reasons = []

    # Sıcaklık
    if temp > 30:
        score -= 40
        reasons.append(f"❌ Çok sıcak ({temp:.0f}°C)")
    elif temp > 25:
        score -= 15
        reasons.append(f"⚠️ Sıcak ({temp:.0f}°C) — sabah/akşam tercih edin")
    elif temp < 10:
        score -= 30
        reasons.append(f"❌ Soğuk ({temp:.0f}°C) — ilaç etkisiz")
    else:
        reasons.append(f"✅ Sıcaklık uygun ({temp:.0f}°C)")

    # Yağış
    if rain_mm > 5:
        score -= 50
        reasons.append(f"❌ Yağış bekleniyor ({rain_mm:.0f}mm)")
    elif rain_mm > 1:
        score -= 20
        reasons.append(f"⚠️ Hafif yağış riski ({rain_mm:.1f}mm)")
    else:
        reasons.append("✅ Yağış yok")

    # Rüzgar
    wind_kmh = wind_ms * 3.6
    if wind_kmh > 20:
        score -= 35
        reasons.append(f"❌ Çok rüzgarlı ({wind_kmh:.0f} km/s)")
    elif wind_kmh > 12:
        score -= 15
        reasons.append(f"⚠️ Rüzgarlı ({wind_kmh:.0f} km/s)")
    else:
        reasons.append(f"✅ Rüzgar uygun ({wind_kmh:.0f} km/s)")

    # Nem
    if humidity > 85:
        score -= 10
        reasons.append(f"⚠️ Yüksek nem (%{humidity})")
    elif humidity < 30:
        score -= 10
        reasons.append(f"⚠️ Düşük nem (%{humidity})")
    else:
        reasons.append(f"✅ Nem uygun (%{humidity})")

    score = max(0, min(100, score))

    if score >= 75:
        status = "✅ İDEAL"
    elif score >= 50:
        status = "🟡 UYGUN"
    elif score >= 25:
        status = "🔶 UYGUN DEĞİL"
    else:
        status = "❌ İLAÇLAMA YAPMAYIN"

    return score, status, reasons


def calculate_disease_risk(temp: float, humidity: float) -> dict:
    """Külleme riski hesapla"""
    risk_score = 0
    if 15 <= temp <= 28 and humidity >= 60:
        risk_score = min(100, int((humidity - 60) * 3 + (28 - abs(temp - 22)) * 3))

    if risk_score >= 70:
        level = "🔴 YÜKSEK"
        color = "#FF4444"
    elif risk_score >= 40:
        level = "🟡 ORTA"
        color = "#FFA500"
    else:
        level = "🟢 DÜŞÜK"
        color = "#00C851"

    return {
        "külleme_risk_score": risk_score,
        "külleme_risk_level": level,
        "külleme_risk_color": color,
        "message": f"Mevcut koşullar külleme için {level.split()[-1].lower()} risk"
    }


def format_date(date_str: str) -> str:
    """2025-06-15 → 15 Haziran Pazar"""
    try:
        date = datetime.strptime(date_str, '%Y-%m-%d')
        months = ['', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
                  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
        days = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe',
                'Cuma', 'Cumartesi', 'Pazar']
        return f"{date.day} {months[date.month]} {days[date.weekday()]}"
    except Exception:
        return date_str


def get_demo_weather() -> dict:
    """API key yoksa demo veri (dinamik tarih)"""
    from datetime import datetime, timedelta
    
    today = datetime.now()
    dates = [(today + timedelta(days=i)) for i in range(5)]
    date_strs = [d.strftime('%Y-%m-%d') for d in dates]
    date_displays = [format_date(d_str) for d_str in date_strs]

    return {
        "current": {
            "temp": 19.5,
            "humidity": 72,
            "description": "parçalı bulutlu",
            "city": "Düzce"
        },
        "forecast": [
            {
                "date": date_strs[0],
                "date_display": date_displays[0],
                "avg_temp": 19.5,
                "avg_humidity": 72,
                "max_wind_kmh": 8.5,
                "rain_mm": 0.0,
                "spray_score": 85,
                "spray_status": "✅ İDEAL",
                "reasons": [
                    "✅ Sıcaklık uygun (19°C)",
                    "✅ Yağış yok",
                    "✅ Rüzgar uygun (8 km/s)"
                ],
                "conditions": "parçalı bulutlu"
            },
            {
                "date": date_strs[1],
                "date_display": date_displays[1],
                "avg_temp": 22.0,
                "avg_humidity": 68,
                "max_wind_kmh": 12.0,
                "rain_mm": 0.0,
                "spray_score": 75,
                "spray_status": "✅ İDEAL",
                "reasons": [
                    "✅ Sıcaklık uygun (22°C)",
                    "✅ Yağış yok",
                    "⚠️ Hafif rüzgar (12 km/s)"
                ],
                "conditions": "açık"
            },
            {
                "date": date_strs[2],
                "date_display": date_displays[2],
                "avg_temp": 15.0,
                "avg_humidity": 88,
                "max_wind_kmh": 6.0,
                "rain_mm": 8.5,
                "spray_score": 15,
                "spray_status": "❌ İLAÇLAMA YAPMAYIN",
                "reasons": [
                    "❌ Yağış bekleniyor (8.5mm)",
                    "⚠️ Yüksek nem (%88)"
                ],
                "conditions": "yağmurlu"
            },
            {
                "date": date_strs[3],
                "date_display": date_displays[3],
                "avg_temp": 17.0,
                "avg_humidity": 75,
                "max_wind_kmh": 9.0,
                "rain_mm": 0.0,
                "spray_score": 80,
                "spray_status": "✅ İDEAL",
                "reasons": [
                    "✅ Sıcaklık uygun (17°C)",
                    "✅ Yağış yok",
                    "✅ Rüzgar uygun"
                ],
                "conditions": "açık"
            },
            {
                "date": date_strs[4],
                "date_display": date_displays[4],
                "avg_temp": 28.5,
                "avg_humidity": 55,
                "max_wind_kmh": 5.0,
                "rain_mm": 0.0,
                "spray_score": 45,
                "spray_status": "🟡 UYGUN",
                "reasons": [
                    "⚠️ Sıcak (28°C) — sabah/akşam tercih edin",
                    "✅ Yağış yok",
                    "✅ Rüzgar uygun"
                ],
                "conditions": "güneşli"
            }
        ],
        "best_spray_day": {
            "date": date_strs[0],
            "date_display": date_displays[0],
            "spray_status": "✅ İDEAL",
            "spray_score": 85
        },
        "disease_risk": {
            "külleme_risk_score": 55,
            "külleme_risk_level": "🟡 ORTA",
            "külleme_risk_color": "#FFA500",
            "message": "Mevcut koşullar külleme için orta risk"
        }
    }

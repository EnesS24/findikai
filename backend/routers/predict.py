from fastapi import APIRouter, File, UploadFile, HTTPException, Form, Depends
from sqlalchemy.orm import Session
from database import get_db, Report
from datetime import datetime
from typing import Optional
import numpy as np
from PIL import Image
import io
import time
import hashlib
import os
import asyncio
from dotenv import load_dotenv

load_dotenv()

router = APIRouter()

# ============================================================
# MODEL YÜKLEME
# ============================================================
session = None
input_name = None

try:
    import onnxruntime as ort
    model_path = os.path.join(os.path.dirname(__file__), 
                              "../models/findik_model.onnx")
    if os.path.exists(model_path):
        session = ort.InferenceSession(model_path)
        input_name = session.get_inputs()[0].name
        print("[BASARILI] AI Model yuklendi!")
    else:
        print("[UYARI] Model dosyasi bulunamadi, demo modu aktif")
except Exception as e:
    print(f"[HATA] Model yuklenemedi: {e}, demo modu aktif")

# ============================================================
# SABİTLER
# ============================================================
CLASSES = [
    'külleme',
    'dal_kanseri',
    'bakteriyel_yanik',
    'findik_kurdu',
    'yesil_kokarca',
    'monilyoz',
    'saglikli'
]

DISEASE_INFO = {
    'külleme': {
        'name_tr': 'Külleme Hastalığı',
        'name_scientific': 'Erysiphe corylacearum',
        'severity_impact': 35,
        'color': '#FF6B6B',
        'emoji': '⚠️',
        'description': (
            'Yaprak yüzeyinde beyaz pudra görünümünde fungal enfeksiyon. '
            'Nemli ve ılıman havalarda hızla yayılır. '
            'Erken müdahale ile kontrol altına alınabilir.'
        ),
        'symptoms': [
            'Yaprak yüzeyinde beyaz-gri pudra kaplama',
            'Yaprak kıvrılması ve sararma',
            'Erken yaprak dökümü',
            'Meyve gelişiminde duraksama'
        ]
    },
    'dal_kanseri': {
        'name_tr': 'Dal Kanseri',
        'name_scientific': 'Cytospora corylicola',
        'severity_impact': 20,
        'color': '#FF8E53',
        'emoji': '🔴',
        'description': (
            'Dal ve gövdelerde kabuk kanseri. '
            'Zayıf bitkiler daha çok etkilenir. '
            'Budama ile yayılma durdurulabilir.'
        ),
        'symptoms': [
            'Dallarda çöküntü ve renk değişimi',
            'Kabuk altında turuncu sporlar',
            'Dal uçlarında kuruma',
            'Reçine akıntısı'
        ]
    },
    'bakteriyel_yanik': {
        'name_tr': 'Bakteriyel Yanıklık',
        'name_scientific': 'Pseudomonas syringae',
        'severity_impact': 15,
        'color': '#FFA500',
        'emoji': '🟠',
        'description': (
            'Soğuk ve yağışlı dönemlerde görülen bakteriyel enfeksiyon. '
            'Bakır bazlı ilaçlarla kontrol edilir.'
        ),
        'symptoms': [
            'Yaprak kenarlarında kahverengi yanık',
            'Çiçek ve tomurcuklarda kararma',
            'Su ile ıslanmış görünüm',
            'Hızlı kuruma'
        ]
    },
    'findik_kurdu': {
        'name_tr': 'Fındık Kurdu',
        'name_scientific': 'Curculio nucum',
        'severity_impact': 25,
        'color': '#8B4513',
        'emoji': '🐛',
        'description': (
            'Meyve içine yumurta bırakan böcek. '
            'Larva iç meyvede gelişir. '
            'Nisan-Mayıs arası ilaçlama kritik.'
        ),
        'symptoms': [
            'Meyve üzerinde küçük delikler',
            'Erken meyve dökümü',
            'İç meyve boşaltılmış',
            'Kurumaya yatmış meyveler'
        ]
    },
    'yesil_kokarca': {
        'name_tr': 'Yeşil Kokarca',
        'name_scientific': 'Palomena prasina',
        'severity_impact': 15,
        'color': '#32CD32',
        'emoji': '🟢',
        'description': (
            'Meyveye emen böcek. '
            'İç meyveyi bozar, acı tat bırakır. '
            'Temmuz-Ağustos arası müdahale gerekir.'
        ),
        'symptoms': [
            'Meyve kabuğunda siyah nokta',
            'İç meyve buruşuk ve lekeli',
            'Acı ve kötü tat',
            'Gelişmemiş meyve'
        ]
    },
    'monilyoz': {
        'name_tr': 'Monilyoz (Kahverengi Çürüklük)',
        'name_scientific': 'Monilinia fructigena',
        'severity_impact': 10,
        'color': '#A0522D',
        'emoji': '🟤',
        'description': (
            'Özellikle hasat döneminde görülen mantar hastalığı. '
            'Nemli koşullarda hızla yayılır.'
        ),
        'symptoms': [
            'Meyvede kahverengi çürüme',
            'Gri-bej renkli sporlar',
            'Meyvenin mumyalaşması',
            'Hızlı yayılma'
        ]
    },
    'saglikli': {
        'name_tr': 'Sağlıklı',
        'name_scientific': '-',
        'severity_impact': 0,
        'color': '#00C851',
        'emoji': '✅',
        'description': (
            'Bitkide hastalık veya zararlı belirtisi tespit edilmedi. '
            'Düzenli bakıma devam edin.'
        ),
        'symptoms': []
    }
}

RECOMMENDATIONS = {
    'külleme': {
        'urgency': 'high',
        'urgency_text': '⚠️ ACİL MÜDAHALE GEREKLİ',
        'action': 'Bu hafta içinde kükürt bazlı fungisit uygulayın',
        'pesticides': [
            {
                'name': 'Kükürt (Sulfur)',
                'dose': '300-400 g / 100L su',
                'timing': 'Sabah 10:00 öncesi veya akşam 17:00 sonrası',
                'type': 'Organik uyumlu',
                'cost_estimate': '₺45-60 / dekar'
            },
            {
                'name': 'Trifloksistrobin',
                'dose': '100-125 ml / 100L su',
                'timing': 'Sakin ve serin havalarda',
                'type': 'Kimyasal',
                'cost_estimate': '₺80-110 / dekar'
            }
        ],
        'warnings': [
            '🌧️ Yağmur öncesi ilaçlama yapmayın',
            '🌬️ Rüzgarlı havada ilaçlama yapmayın',
            '☀️ Öğle sıcağında uygulamayın',
            '🔄 14-21 gün sonra tekrarlayın'
        ],
        'prevention': [
            'Bahçe havalanmasını artırın',
            'Aşırı azotlu gübreden kaçının',
            'Hastalıklı dalları yakarak imha edin'
        ]
    },
    'dal_kanseri': {
        'urgency': 'medium',
        'urgency_text': '🔶 ORTA ÖNCELİK',
        'action': 'Hastalıklı dalları kesin ve bakır oksit uygulayın',
        'pesticides': [
            {
                'name': 'Bakır Oksiklorür',
                'dose': '250-300 g / 100L su',
                'timing': 'İlkbaharda tomurcuk kabarması öncesi',
                'type': 'Organik uyumlu',
                'cost_estimate': '₺35-50 / dekar'
            }
        ],
        'warnings': [
            '✂️ Kesim aletlerini dezenfekte edin',
            '🔥 Kesilen dalları yakın',
            '💊 Kesim yerlerine fungisitli macun sürün'
        ],
        'prevention': [
            'Kış budamasını dikkatli yapın',
            'Dondan kaynaklı yaralanmaları önleyin',
            'Bitkiyi dengeli besleyin'
        ]
    },
    'bakteriyel_yanik': {
        'urgency': 'medium',
        'urgency_text': '🔶 ORTA ÖNCELİK',
        'action': 'Bakır bazlı bakterisit uygulayın',
        'pesticides': [
            {
                'name': 'Bakır Hidroksit',
                'dose': '200-250 g / 100L su',
                'timing': 'Yağış sonrası, yapraklar kuruyunca',
                'type': 'Organik uyumlu',
                'cost_estimate': '₺40-60 / dekar'
            }
        ],
        'warnings': [
            '🌧️ Yağışlı dönemlerde koruyucu ilaçlama yapın',
            '✂️ Hastalıklı dalları 20 cm sağlam dokuya kadar kesin'
        ],
        'prevention': [
            'Hava sirkülasyonunu artırın',
            'Aşırı sulama yapmayın'
        ]
    },
    'findik_kurdu': {
        'urgency': 'high',
        'urgency_text': '⚠️ ACİL — HASAT KAYBI RİSKİ',
        'action': 'Nisan-Mayıs arası erişkinlere karşı insektisit uygulayın',
        'pesticides': [
            {
                'name': 'Deltamethrin',
                'dose': '30-40 ml / 100L su',
                'timing': 'Nisan sonu - Mayıs başı',
                'type': 'Kimyasal',
                'cost_estimate': '₺55-75 / dekar'
            }
        ],
        'warnings': [
            '📅 Zamanlama kritik — çiçeklenme sonrası ilaçlayın',
            '🍯 Arılara dikkat — sabah veya akşam ilaçlayın',
            '🔁 2 hafta arayla 2-3 uygulama gerekli'
        ],
        'prevention': [
            'Yere düşen meyveleri toplayın',
            'Hasattan sonra toprak işleme yapın'
        ]
    },
    'yesil_kokarca': {
        'urgency': 'medium',
        'urgency_text': '🔶 ORTA ÖNCELİK',
        'action': 'Temmuz-Ağustos arası permetrin bazlı ilaç uygulayın',
        'pesticides': [
            {
                'name': 'Deltamethrin',
                'dose': '30 ml / 100L su',
                'timing': 'Sabah erken saatlerde',
                'type': 'Kimyasal',
                'cost_estimate': '₺50-70 / dekar'
            }
        ],
        'warnings': [
            '🌿 Çevre kenarlarına dikkat edin',
            '🔄 Yüksek baskıda 10-14 gün arayla tekrarlayın'
        ],
        'prevention': [
            'Bahçe çevresi temizliğine dikkat edin',
            'Yabani bitkileri temizleyin'
        ]
    },
    'monilyoz': {
        'urgency': 'low',
        'urgency_text': '🟡 DÜŞÜK ÖNCELİK',
        'action': 'Hasarlı meyveleri toplayın, hasat öncesi fungisit uygulayın',
        'pesticides': [
            {
                'name': 'Tebuconazole',
                'dose': '75 ml / 100L su',
                'timing': 'Hasattan 3-4 hafta önce',
                'type': 'Kimyasal',
                'cost_estimate': '₺65-85 / dekar'
            }
        ],
        'warnings': [
            '🧹 Çürük meyveleri toprakta bırakmayın',
            '💨 Hasat sonrası iyi havalandırma sağlayın'
        ],
        'prevention': [
            'Bol yağışlı dönemlerde önleyici fungisit',
            'Serin ve kuru ortamda muhafaza edin'
        ]
    },
    'saglikli': {
        'urgency': 'none',
        'urgency_text': '✅ MÜDAHALE GEREKMİYOR',
        'action': 'Bitkileriniz sağlıklı. Önleyici bakımı sürdürün.',
        'pesticides': [],
        'warnings': [],
        'prevention': [
            'Düzenli bahçe kontrolüne devam edin',
            'Dengeli gübreleme yapın',
            'Aylık fotoğraf çekerek karşılaştırma yapın'
        ]
    }
}

# ============================================================
# YARDIMCI FONKSİYONLAR
# ============================================================
def preprocess_image(image_bytes: bytes) -> np.ndarray:
    """Görüntüyü modele hazırla"""
    image = Image.open(io.BytesIO(image_bytes)).convert('RGB')
    image = image.resize((224, 224))
    img_array = np.array(image, dtype=np.float32) / 255.0
    img_array = np.expand_dims(img_array, axis=0)
    return img_array


def get_demo_prediction(image_bytes: bytes):
    """
    Gemini Vision API yoksa ya da başarısız olursa son çare olarak
    hash-based deterministik demo tahmini kullanılır.
    """
    img_hash = int(hashlib.md5(image_bytes[:1000]).hexdigest(), 16)
    disease_idx = img_hash % 7
    confidence = 0.72 + (img_hash % 20) / 100.0

    probs = [0.01] * 7
    probs[disease_idx] = round(confidence, 3)
    remaining = round(1.0 - confidence, 3)
    for i in range(7):
        if i != disease_idx:
            probs[i] = round(remaining / 6, 3)

    return disease_idx, confidence, probs


def run_inference(img_array: np.ndarray):
    """ONNX model ile tahmin yap"""
    result = session.run(None, {input_name: img_array})
    all_probs = result[0][0].tolist()
    predicted_class = int(np.argmax(all_probs))
    confidence = float(all_probs[predicted_class])
    return predicted_class, confidence, all_probs


# ============================================================
# ANA ENDPOINT
# ============================================================
@router.post("/predict")
async def predict_disease(
    file: UploadFile = File(...),
    latitude: float = Form(40.8439),
    longitude: float = Form(31.1565),
    db: Session = Depends(get_db)
):
    # Dosya tipi kontrolü
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="Lütfen geçerli bir görüntü dosyası yükleyin (JPG, PNG)"
        )

    content = await file.read()

    # Boyut kontrolü (10MB)
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="Dosya boyutu 10MB'dan büyük olamaz"
        )

    start_time = time.time()
    ai_reasoning = ""

    try:
        img_array = preprocess_image(content)

        # ──────────────────────────────────────────────────────────────
        # Öncelik: 1) ONNX Model  2) Gemini Vision  3) Hash Demo
        # ──────────────────────────────────────────────────────────────
        loop = asyncio.get_running_loop()

        if session is not None:
            # Gerçek ONNX modeli
            predicted_class, confidence, all_probs = await loop.run_in_executor(
                None, run_inference, img_array
            )
            is_demo = False

        else:
            # Gemini Vision ile gerçek analiz dene
            from services.gemini_vision import analyze_with_gemini
            gemini_result = await loop.run_in_executor(
                None, analyze_with_gemini, content
            )

            if gemini_result is not None:
                predicted_class = gemini_result["predicted_idx"]
                confidence      = gemini_result["confidence"]
                all_probs       = gemini_result["probs"]
                ai_reasoning    = gemini_result.get("reasoning", "")
                is_demo         = False
                print(f"[GEMINI] Analiz başarılı: {CLASSES[predicted_class]} %{confidence*100:.1f}")
            else:
                # Son çare: hash demo
                predicted_class, confidence, all_probs = await loop.run_in_executor(
                    None, get_demo_prediction, content
                )
                is_demo = True
                print("[DEMO] Hash tabanlı demo tahmin kullanıldı.")

        inference_time = time.time() - start_time
        disease_key = CLASSES[predicted_class]
        disease_info = DISEASE_INFO[disease_key]
        recommendation = RECOMMENDATIONS[disease_key]

        # Düşük güven uyarısı
        confidence_warning = ""
        if confidence < 0.70:
            confidence_warning = (
                "⚠️ Güven skoru düşük. "
                "Farklı açıdan fotoğraf çekin veya uzman kontrolü yapın."
            )

        # Verim kaybı (şiddet sabit orta, güven ≠ şiddet)
        base_impact = disease_info['severity_impact']
        estimated_loss = base_impact * 0.5  # Orta şiddet varsayımı

        # Gelir kaybı (₺90/kg, 200 kg/dekar)
        financial_loss = (estimated_loss / 100) * 200 * 90

        # Tüm olasılıklar listesi
        all_probabilities = [
            {
                "disease": CLASSES[i],
                "name": DISEASE_INFO[CLASSES[i]]['name_tr'],
                "probability": round(prob * 100, 1)
            }
            for i, prob in enumerate(all_probs)
        ]

        # Hava durumu (import burada yapılır, circular import olmasın)
        from services.weather_service import get_spray_timing
        spray_timing = await get_spray_timing(latitude, longitude)

        # ──────────────────────────────────────────────────────────────
        # Gerçek veriyi veritabanına kaydet
        # ──────────────────────────────────────────────────────────────
        try:
            new_report = Report(
                lat=latitude,
                lon=longitude,
                disease=disease_key,
                severity="orta",
                village="Mobil Analiz",
                date=datetime.now().strftime('%Y-%m-%d')
            )
            db.add(new_report)
            db.commit()
            print(f"[DB] Yeni analiz eklendi: {disease_key}")
        except Exception as e:
            print(f"[DB KAYIT HATASI] {e}")

        return {
            "success": True,
            "is_demo": is_demo,
            "inference_time_ms": round(inference_time * 1000, 1),
            "ai_reasoning": ai_reasoning,

            "disease": {
                "key": disease_key,
                "name": disease_info['name_tr'],
                "scientific_name": disease_info['name_scientific'],
                "confidence": round(confidence * 100, 1),
                "color": disease_info['color'],
                "emoji": disease_info['emoji'],
                "description": disease_info['description'],
                "symptoms": disease_info['symptoms'],
                "is_healthy": disease_key == 'saglikli',
                "confidence_warning": confidence_warning
            },

            "severity": {
                "level": "Orta (Tahmini)",
                "estimated_yield_loss_percent": round(estimated_loss, 1),
                "estimated_financial_loss_per_dekar": round(financial_loss)
            },

            "all_probabilities": all_probabilities,
            "recommendation": recommendation,
            "spray_timing": spray_timing,

            "analyzed_at": time.strftime("%Y-%m-%d %H:%M:%S"),
            "location": {"lat": latitude, "lon": longitude}
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Analiz sırasında hata oluştu: {str(e)}"
        )

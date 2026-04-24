"""
Gemini Vision tabanlı fındık hastalığı analiz servisi.
ONNX model yokken gerçek görüntü analizi yapar.
"""
import os
import json
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

# Desteklenen hastalık sınıfları (aynı CLASSES listesi)
CLASSES = [
    'külleme',
    'dal_kanseri',
    'bakteriyel_yanik',
    'findik_kurdu',
    'yesil_kokarca',
    'monilyoz',
    'saglikli'
]

GEMINI_PROMPT = """
Sen bir uzman ziraat mühendisi ve bitki patoloğusun. Fındık bitkisi (Corylus avellana) 
yapraklarını, meyvelerini ve dallarını inceleyerek hastalık ve zararlı tespiti yapıyorsun.

Sana verilen görüntüyü dikkatle analiz et. Aşağıdaki 7 kategoriden biri veya birkaçını 
tespit edebilirsin:

1. külleme - Powdery mildew (Erysiphe corylacearum): Yaprak yüzeyinde beyaz pudra/toz görünümü, 
   gri-beyaz kaplama, yaprak kıvrılması
2. dal_kanseri - Branch canker (Cytospora corylicola): Dallarda çöküntü, renk değişimi, 
   kabuk altında turuncu/kırmızımsı sporlar, dal ucu kuruması
3. bakteriyel_yanik - Bacterial blight (Pseudomonas syringae): Yaprak kenarlarında kahverengi 
   yanık belirtisi, su emilmiş görünüm, hızlı kararma
4. findik_kurdu - Hazelnut weevil (Curculio nucum): Meyve üzerinde küçük delikler, 
   erken meyve dökümü, iç kısım oyulmuş görünüm
5. yesil_kokarca - Green stink bug (Palomena prasina): Meyve kabuğunda siyah nokta izleri, 
   buruşuk veya çökmüş meyve alanları
6. monilyoz - Brown rot (Monilinia fructigena): Meyve veya yaprakta kahverengi çürüme, 
   gri-bej renkli sporlar
7. saglikli - Sağlıklı bitki: Belirgin bir hastalık veya zararlı belirtisi yok

GÖREVIN:
- Görüntüyü dikkatlice incele
- En olası teşhisi belirle
- Her sınıf için 0.0-1.0 arası olasılık değeri ver (toplamı 1.0 olmalı)

SADECE aşağıdaki JSON formatında yanıt ver, başka hiçbir metin ekleme:
{
  "primary_class": "külleme",
  "confidence": 0.87,
  "reasoning": "Yaprak yüzeyinde karakteristik beyaz pudra kaplama görülmektedir...",
  "probabilities": {
    "külleme": 0.87,
    "dal_kanseri": 0.03,
    "bakteriyel_yanik": 0.02,
    "findik_kurdu": 0.01,
    "yesil_kokarca": 0.01,
    "monilyoz": 0.02,
    "saglikli": 0.04
  }
}

Eğer görüntü fındık bitkisiyle ilgili değilse veya analiz edilemiyorsa:
{
  "primary_class": "saglikli",
  "confidence": 0.50,
  "reasoning": "Görüntü net değil veya fındık bitkisi tespit edilemedi.",
  "probabilities": {
    "külleme": 0.08,
    "dal_kanseri": 0.08,
    "bakteriyel_yanik": 0.08,
    "findik_kurdu": 0.08,
    "yesil_kokarca": 0.08,
    "monilyoz": 0.08,
    "saglikli": 0.52
  }
}
"""


def analyze_with_gemini(image_bytes: bytes) -> dict | None:
    """
    Gemini Vision ile fotoğrafı analiz et.
    Başarılı olursa dict döner, başarısız olursa None döner.
    """
    if not GEMINI_API_KEY or GEMINI_API_KEY == "buraya_gemini_api_key_yaz":
        return None

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=GEMINI_API_KEY)

        # MIME tipini belirle
        if image_bytes[:4] == b'\x89PNG':
            mime_type = 'image/png'
        else:
            mime_type = 'image/jpeg'

        # Görüntüyü bytes olarak gönder
        image_part = types.Part.from_bytes(data=image_bytes, mime_type=mime_type)
        text_part  = types.Part.from_text(text=GEMINI_PROMPT)

        response = client.models.generate_content(
            model='gemini-1.5-flash',
            contents=[types.Content(parts=[text_part, image_part])],
        )

        raw_text = response.text.strip()

        # JSON bloğunu çıkar (```json ... ``` varsa temizle)
        if "```" in raw_text:
            raw_text = raw_text.split("```")[1]
            if raw_text.startswith("json"):
                raw_text = raw_text[4:]
            raw_text = raw_text.strip()

        result = json.loads(raw_text)

        # Doğrulama
        primary = result.get("primary_class", "saglikli")
        if primary not in CLASSES:
            primary = "saglikli"

        confidence = float(result.get("confidence", 0.75))
        probs_dict = result.get("probabilities", {})

        # Olasılıkları liste haline getir (CLASSES sırasına göre)
        probs_list = [float(probs_dict.get(c, 0.01)) for c in CLASSES]

        # Toplamı normalize et
        total = sum(probs_list)
        if total > 0:
            probs_list = [p / total for p in probs_list]

        predicted_idx = CLASSES.index(primary)

        print(f"[GEMINI] Teşhis: {primary} (%{confidence*100:.1f}) — {result.get('reasoning', '')[:80]}")

        return {
            "predicted_idx": predicted_idx,
            "confidence": confidence,
            "probs": probs_list,
            "reasoning": result.get("reasoning", ""),
        }

    except json.JSONDecodeError as e:
        print(f"[GEMINI] JSON parse hatası: {e}")
        return None
    except Exception as e:
        print(f"[GEMINI] Hata: {e}")
        return None

import requests
import io
from PIL import Image

img = Image.new('RGB', (200, 200), color = (34, 139, 34))
img_byte_arr = io.BytesIO()
img.save(img_byte_arr, format='JPEG')
img_byte_arr.seek(0)

url = "http://127.0.0.1:8000/api/predict"
files = {'file': ('test_image.jpg', img_byte_arr, 'image/jpeg')}
data = {'latitude': '40.8439', 'longitude': '31.1565'}

print("API'ye istek gonderiliyor...")
response = requests.post(url, files=files, data=data)

print(f"Durum Kodu: {response.status_code}")
if response.status_code == 200:
    res = response.json()
    print("Tahmin:", res['disease']['key'])
    print("Guven (Confidence):", res['disease']['confidence'])
    print("Reasoning:", res.get('ai_reasoning', '')[:50] + "...")

print("\nIstatistikler kontrol ediliyor...")
stats_response = requests.get("http://127.0.0.1:8000/api/stats")
if stats_response.status_code == 200:
    print(stats_response.json())

import google.generativeai as genai
import os
from dotenv import load_dotenv

load_dotenv()
key = os.getenv('GEMINI_API_KEY')
print(f"Key: {key[:20]}...")
genai.configure(api_key=key)
model = genai.GenerativeModel('gemini-1.5-flash')
r = model.generate_content('Merhaba, bu bir test. Kisa cevap ver.')
print('GEMINI OK:', r.text[:100])

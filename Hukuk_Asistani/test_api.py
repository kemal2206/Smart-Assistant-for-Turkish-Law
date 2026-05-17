import os
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()
api_key = os.getenv("GOOGLE_API_KEY")

if not api_key:
    print("❌ HATA: .env dosyasında GOOGLE_API_KEY bulunamadı!")
else:
    genai.configure(api_key=api_key)
    print("✅ API Key bulundu! Google'a soruluyor...\n")
    print("Kullanabileceğin Modeller:")
    try:
        for m in genai.list_models():
            if 'generateContent' in m.supported_generation_methods:
                print(f"- {m.name.replace('models/', '')}")
    except Exception as e:
        print(f"❌ Google reddetti: {e}")
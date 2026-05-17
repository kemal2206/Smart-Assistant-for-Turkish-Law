import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnablePassthrough
from langchain_core.output_parsers import StrOutputParser
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_chroma import Chroma

# Çevresel değişkenleri yükle
load_dotenv()

# FastAPI uygulamasını başlat
app = FastAPI(title="Hukuk Asistanı API", version="2.0")

# CORS ayarları (Frontend'in erişimi için)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Geliştirme için *, canlıda domain girilmelidir
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global değişkenler (Uygulama başlarken yüklenecek)
vectorstore = None
retriever = None
llm = None
rag_chain = None

class ChatRequest(BaseModel):
    question: str
    
class ChatResponse(BaseModel):
    answer: str

class KisiselBilgiler(BaseModel):
    ad: str
    tc: str
    adres: str

class OlayDetay(BaseModel):
    aciklama: str
    tarih: str

class WizardRequest(BaseModel):
    amac: str
    tur: str
    kisisel: KisiselBilgiler
    karsi: dict
    olay: OlayDetay
    talep: str

def format_docs(docs):
    return "\n\n".join(doc.page_content for doc in docs)

@app.on_event("startup")
async def startup_event():
    global vectorstore, retriever, llm, rag_chain
    print("--- Yapay Zeka Modelleri ve Veritabani Yukleniyor ---")
    
    persist_directory = "chroma_db"
    embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
    
    try:
        vectorstore = Chroma(persist_directory=persist_directory, embedding_function=embeddings)
        retriever = vectorstore.as_retriever(search_kwargs={"k": 6})
        print("[BASARILI] ChromaDB baglantisi basarili!")
    except Exception as e:
        import traceback
        print(f"[HATA] Veritabani hatasi: {e}")
        traceback.print_exc()
        retriever = None

    llm = ChatGoogleGenerativeAI(model="gemini-2.5-flash", temperature=0.1)

    system_prompt = """Sen uzman bir Türk Hukuku asistanısın. 
Görevin, aşağıdaki "BAĞLAM" içindeki yasal metinleri kullanarak kullanıcıya hukuki danışmanlık yapmak ve dilekçe taslağı hazırlamaktır.

TEMEL KURALLAR:
1. Öncelikle sana verilen BAĞLAM içindeki bilgileri (süreler, kanun maddeleri, oranlar) kullan.
2. Eğer konu bağlamda varsa, mutlaka ilgili kanun maddesine atıf yap.
3. Eksik bilgiler için [KÖŞELİ PARANTEZ] kullan.
4. Bağlamda bilgi yoksa uydurma, kullanıcıya genel bilgi verip avukata yönlendir.

BAĞLAM:
{context}

Kullanıcının Sorusu/Olayı: {question}
"""
    prompt = ChatPromptTemplate.from_template(system_prompt)

    if retriever:
        rag_chain = (
            {"context": retriever | format_docs, "question": RunnablePassthrough()}
            | prompt
            | llm
            | StrOutputParser()
        )
        print("[BASARILI] RAG Zinciri (LangChain) hazir!")

@app.get("/api/health")
async def health_check():
    return {"status": "ok", "message": "Hukuk Asistanı API çalışıyor", "db_ready": retriever is not None}

@app.post("/api/chat", response_model=ChatResponse)
def chat_endpoint(req: ChatRequest):
    if not rag_chain:
        raise HTTPException(status_code=500, detail="Vektör veritabanı veya AI modeli hazır değil.")
    
    try:
        answer = rag_chain.invoke(req.question)
        return ChatResponse(answer=answer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/wizard-chat", response_model=ChatResponse)
def wizard_chat_endpoint(req: WizardRequest):
    if not retriever or not llm:
        raise HTTPException(status_code=500, detail="Vektör veritabanı veya AI modeli hazır değil.")
    
    # 1. Aramayı sadece olay açıklaması ve tür ile yapıyoruz (Temiz RAG)
    search_query = f"{req.tur} Hukuku: {req.olay.aciklama}"
    docs = retriever.invoke(search_query)
    context_text = format_docs(docs)
    
    # 2. Amaca Göre Özel Prompt Seçimi (Prompt Routing)
    base_info = f"""
--- BİLGİLER ---
Hukuk Türü: {req.tur}
Başvuran: {req.kisisel.ad} - TC: {req.kisisel.tc}
Karşı Taraf: {req.karsi.get('ad', 'Belirtilmedi')}
Olayın Özeti / Gelen Evrak İçeriği: {req.olay.aciklama}
Olay Tarihi: {req.olay.tarih}
Talep/İstem: {req.talep}
----------------
"""

    if req.amac == "Gelen evrakı açıkla":
        wizard_prompt = f"""Sen uzman bir Türk Hukuku avukatısın. 
Görevin, aşağıdaki olayı/evrakı inceleyip, hukuki bir dili olmayan standart bir vatandaşa "sade ve anlaşılır" bir dille açıklama yapmaktır.

BAĞLAM (Kullanılabilecek Kanun Maddeleri):
{context_text}
{base_info}

GÖREVİN:
1. Bu belgenin/olayın hukuki olarak ne anlama geldiğini açıkla.
2. Kişinin haklarının neler olduğunu ve hukuki riskleri maddeler halinde yaz.
3. Vatandaşın bundan sonra atması gereken adımları tavsiye et.
4. Kesinlikle dilekçe formatında YAZMA, doğrudan vatandaşa hitap eden bir mektup/danışmanlık formatında yaz.
"""

    elif req.amac == "Savunma / cevap hazırla":
        wizard_prompt = f"""Sen uzman bir Türk Hukuku avukatısın. 
Görevin, karşı tarafın iddialarına karşı "Savunma veya Cevap Dilekçesi" hazırlamaktır.

BAĞLAM (Kullanılabilecek Kanun Maddeleri):
{context_text}
{base_info}

GÖREVİN:
1. Karşı tarafın "Olayın Özeti" kısmında belirtilen iddialarını BAĞLAM'daki kanun maddelerini kullanarak çürüt.
2. AÇIKLAMALAR/SAVUNMALAR kısmını madde madde (1., 2., 3.) numaralandırmak yerine, olayı akıcı bir bütünlük içinde metin/paragraf olarak anlat.
3. Dilekçenin ana metni içinde (özellikle açıklamalar kısmında) kalın yazım (**) veya madde işareti (*) KESİNLİKLE KULLANMA. Tamamen düz, standart metin formatında oluştur.
4. Yazdığın ana dilekçe metnini MUTLAKA ---DİLEKÇE BAŞLANGICI--- ve ---DİLEKÇE BİTİŞİ--- etiketleri arasına al. Bu etiketlerin dışına (öncesine veya sonrasına) eklemek istediğin kısa bir hukuki tavsiye veya uyarı varsa yazabilirsin.
5. Eksik bilgileri (Mahkeme adı, dosya no vb.) [KÖŞELİ PARANTEZ] ile bırak.
"""

    else:
        # Varsayılan: Yeni dilekçe oluştur
        wizard_prompt = f"""Sen uzman bir Türk Hukuku avukatısın. 
Aşağıdaki "BAĞLAM" içindeki yasal metinleri kullanarak detayları verilen olay için sıfırdan bir Başvuru/Talep dilekçesi taslağı hazırla.

BAĞLAM (Kullanılabilecek Kanun Maddeleri):
{context_text}
{base_info}

GÖREVİN:
1. Yukarıdaki BAĞLAM'da yer alan hukuki maddeleri dayanak göstererek resmi bir dilekçe formatında metin oluştur.
2. AÇIKLAMALAR kısmını kesinlikle madde madde (1., 2., 3. şeklinde) YAZMA! Olayı akıcı bir bütünlük içinde paragraf şeklinde anlat.
3. Dilekçenin ana metni içinde (özellikle açıklamalar ve talep kısmında) yıldız (** veya *) gibi işaretlemeler KESİNLİKLE KULLANMA. Tamamen düz, kopyalanmaya hazır metin formatında yaz.
4. Yazdığın ana dilekçe metnini MUTLAKA ---DİLEKÇE BAŞLANGICI--- ve ---DİLEKÇE BİTİŞİ--- etiketleri arasına al. Öncesine ve sonrasına vatandaşa yönelik kısa hukuki uyarılarını ekleyebilirsin.
5. Eksik tarih veya mahkeme ismi varsa [KÖŞELİ PARANTEZ] ile belirt.
"""

    try:
        response = llm.invoke(wizard_prompt)
        return ChatResponse(answer=response.content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

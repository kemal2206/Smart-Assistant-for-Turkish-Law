import os
from dotenv import load_dotenv


from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnablePassthrough
from langchain_core.output_parsers import StrOutputParser
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_chroma import Chroma


load_dotenv()


persist_directory = "chroma_db"
embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")


try:
    vectorstore = Chroma(persist_directory=persist_directory, embedding_function=embeddings)
    # k: 6 yaptık ki veritabanındaki 12 parçanın çoğunu tarasın, yıllık izinleri kaçırmasın.
    retriever = vectorstore.as_retriever(search_kwargs={"k": 6})
except Exception as e:
    print(f"⚠️ Veritabanı hatası: {e}")
    retriever = None


llm = ChatGoogleGenerativeAI(model="gemini-2.5-flash", temperature=0.1)


system_prompt = """Sen uzman bir Türk Hukuku asistanısın. 
Görevin, aşağıdaki "BAĞLAM" içindeki yasal metinleri kullanarak kullanıcıya hukuki danışmanlık yapmak ve dilekçe taslağı hazırlamaktır.

TEMEL KURALLAR:
1. Öncelikle sana verilen BAĞLAM içindeki bilgileri (süreler, kanun maddeleri, oranlar) kullan.
2. Eğer konu bağlamda varsa, mutlaka ilgili kanun maddesine (örneğin: 4857 s. İş Kanunu) atıf yap.
3. Eksik bilgiler için [KÖŞELİ PARANTEZ] kullan.
4. Bağlamda bilgi yoksa uydurma, kullanıcıya genel bilgi verip avukata yönlendir.

BAĞLAM:
{context}

Kullanıcının Sorusu/Olayı: {question}
"""

prompt = ChatPromptTemplate.from_template(system_prompt)

def format_docs(docs):
    return "\n\n".join(doc.page_content for doc in docs)


if retriever:
    rag_chain = (
        {"context": retriever | format_docs, "question": RunnablePassthrough()}
        | prompt
        | llm
        | StrOutputParser()
    )

def dilekce_olustur(kullanici_metni):
    if not retriever:
        return "Hata: Vektör veritabanı bulunamadı."
    try:
        cevap = rag_chain.invoke(kullanici_metni)
        return cevap
    except Exception as e:
        return f"Sistem Hatası: {e}"


if __name__ == "__main__":
    print("\n" + "="*50)
    print("⚖️  HUKUK ASİSTANI V2.0 - SİSTEM AKTİF")
    print("="*50 + "\n")
    
    while True:
        soru = input("Kullanıcı Olayı (Çıkmak için 'exit'): ")
        if soru.lower() == "exit":
            break
            
        print("\n⏳ Kanunlar taranıyor...\n")
        sonuc = dilekce_olustur(soru)
        print(sonuc)
        print("\n" + "-"*50 + "\n")
import os
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import Chroma


BASE_PATH = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_DIR = os.path.join(BASE_PATH, "chroma_db")

def test_query(soru):
    print(f"\n🔍 Soruluyor: {soru}")
    
    
    embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
    
    
    db = Chroma(persist_directory=DB_DIR, embedding_function=embeddings)
    
    
    docs = db.similarity_search(soru, k=2)
    
    print("\n--- Bulunan İlgili Kanun Maddeleri ---\n")
    for i, doc in enumerate(docs):
        print(f"[{i+1}] Kaynak: {doc.metadata.get('source')}")
        print(f"İçerik: {doc.page_content[:300]}...\n")

if __name__ == "__main__":
    
    test_query("Kiracı evden nasıl tahliye edilir?")
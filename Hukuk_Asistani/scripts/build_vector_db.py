import os
from langchain_community.document_loaders import DirectoryLoader, TextLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import Chroma

BASE_PATH = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_DIR = os.path.join(BASE_PATH, "chroma_db")
DATA_DIR = os.path.join(BASE_PATH, "data", "processed")

def build_db():
    print("--- Vektör Veritabanı İnşası Başlıyor... ---")
    
    if not os.path.exists(DATA_DIR) or not os.listdir(DATA_DIR):
        print(f"HATA: {DATA_DIR} klasörü boş! Önce clean_data.py çalıştır.")
        return

    # Mevzuat ve içtihat gibi metadata etiketleri eklenebilecek şekilde yapılandırıyoruz
    loader = DirectoryLoader(DATA_DIR, glob="*.md", loader_cls=TextLoader)
    documents = loader.load()
    print(f"--- {len(documents)} adet döküman okundu. ---")

    # Parent-child chunking veya standart chunking (Metadata ile)
    text_splitter = RecursiveCharacterTextSplitter(chunk_size=700, chunk_overlap=70)
    docs = text_splitter.split_documents(documents)
    
    # Her parçaya dosya isminden veya path'den metadata ekleyelim
    for doc in docs:
        filename = os.path.basename(doc.metadata.get('source', ''))
        # Örnek: Eğer dosya adında 'anayasa' geçiyorsa metadata'ya type=anayasa ekle
        if 'anayasa' in filename.lower():
            doc.metadata['type'] = 'anayasa'
        elif 'ictihat' in filename.lower() or 'karar' in filename.lower():
            doc.metadata['type'] = 'ictihat'
        else:
            doc.metadata['type'] = 'mevzuat'

    print(f"--- Metinler {len(docs)} küçük parçaya bölündü ve metadataları eklendi. ---")

    print("--- Embedding modeli yükleniyor (Lütfen bekleyin)... ---")
    embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")

    # İleride collection_name parametresini de değiştirebilirsiniz
    print("--- Vektörler oluşturuluyor ve kaydediliyor... ---")
    vector_db = Chroma.from_documents(
        documents=docs, 
        embedding=embeddings, 
        persist_directory=DB_DIR,
        collection_name="hukuk_koleksiyonu"
    )
    
    print(f"--- BAŞARILI: Veritabanı '{DB_DIR}' klasörüne kuruldu! ---")

if __name__ == "__main__":
    build_db()
import re
import os

def professional_cleaner(text):
    
    text = re.sub(r'[ \t]+', ' ', text)
    
    
    text = re.sub(r'\.{2,}|_{2,}', '[REQUIRED_INPUT]', text)
    
    
    text = "\n".join([line.strip() for line in text.split("\n")])
    
    return text.strip()

def process_all_files():
    
    base_path = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    raw_path = os.path.join(base_path, 'data', 'raw')
    processed_path = os.path.join(base_path, 'data', 'processed')
    
    if not os.path.exists(processed_path):
        os.makedirs(processed_path)

    print("--- Temizlik işlemi başlıyor... ---")
    
    files_found = False
    for filename in os.listdir(raw_path):
        if filename.endswith(".md"):
            files_found = True
            with open(os.path.join(raw_path, filename), 'r', encoding='utf-8') as f:
                content = f.read()
                
            clean_content = professional_cleaner(content)
            
            new_filename = f"cleaned_{filename}"
            with open(os.path.join(processed_path, new_filename), 'w', encoding='utf-8') as f:
                f.write(clean_content)
            print(f"Başarıyla temizlendi: {filename}")
    
    if not files_found:
        print("HATA: data/raw klasöründe .md dosyası bulunamadı!")

if __name__ == "__main__":
    process_all_files()
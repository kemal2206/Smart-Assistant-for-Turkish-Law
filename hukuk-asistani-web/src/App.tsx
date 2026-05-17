import React, { useState, useRef, useEffect } from 'react';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'ai';
}

type AppMode = 'HOME' | 'CHAT' | 'WIZARD';

function App() {
  const [mode, setMode] = useState<AppMode>('HOME');
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem('hukuk_chat_history');
    return saved ? JSON.parse(saved) : [];
  });
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const exportToWord = (text: string) => {
    let extractedText = text;
    const match = text.match(/---DİLEKÇE BAŞLANGICI---([\s\S]*?)---DİLEKÇE BİTİŞİ---/);
    if (match && match[1]) {
      extractedText = match[1].trim();
    }

    const preHtml = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Dilekce</title></head><body>";
    const postHtml = "</body></html>";
    const html = preHtml + extractedText.replace(/\n/g, '<br>') + postHtml;

    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const downloadLink = document.createElement("a");
    downloadLink.href = URL.createObjectURL(blob);
    downloadLink.download = "Hukuk_Asistani_Belge.doc";
    
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  // --- WIZARD STATE ---
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 6;
  const [wizardData, setWizardData] = useState({
    amac: '',
    tur: '',
    kisisel: { ad: '', tc: '', tel: '', eposta: '', adres: '' },
    karsi: { ad: '', adres: '' },
    olay: { aciklama: '', tarih: '' },
    talep: ''
  });
  // --------------------

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('hukuk_chat_history', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    if (mode === 'CHAT') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, mode]);

  const clearHistory = () => {
    if (window.confirm('Tüm sohbet geçmişini silmek istediğinize emin misiniz?')) {
      setMessages([]);
      localStorage.removeItem('hukuk_chat_history');
      setMode('HOME');
    }
  };

  const sendToApi = async (question: string) => {
    setMode('CHAT');
    
    const userMsg: Message = { id: Date.now().toString(), text: question, sender: 'user' };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const response = await fetch('http://localhost:8000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question })
      });

      if (!response.ok) throw new Error('API Hatası');

      const data = await response.json();
      const aiMsg: Message = { id: (Date.now() + 1).toString(), text: data.answer, sender: 'ai' };
      setMessages(prev => [...prev, aiMsg]);
    } catch (error) {
      console.error(error);
      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        text: 'Üzgünüm, sunucuya bağlanırken bir hata oluştu. Backend çalışıyor mu kontrol edin.',
        sender: 'ai'
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendFromHome = () => {
    if (!inputValue.trim()) return;
    sendToApi(inputValue);
    setInputValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSendFromHome();
    }
  };

  const handleWizardSubmit = async () => {
    setMode('CHAT');
    
    const userMsg: Message = { 
      id: Date.now().toString(), 
      text: `(Adım adım sihirbaz ile ${wizardData.tur} alanında bir dilekçe oluşturuluyor...)`, 
      sender: 'user' 
    };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const response = await fetch('http://localhost:8000/api/wizard-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wizardData)
      });

      if (!response.ok) throw new Error('API Hatası');

      const data = await response.json();
      const aiMsg: Message = { id: (Date.now() + 1).toString(), text: data.answer, sender: 'ai' };
      setMessages(prev => [...prev, aiMsg]);
    } catch (error) {
      console.error(error);
      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        text: 'Üzgünüm, sunucuya bağlanırken bir hata oluştu. Backend çalışıyor mu kontrol edin.',
        sender: 'ai'
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  // --- WIZARD RENDERER ---
  const renderWizardStep = () => {
    switch(currentStep) {
      case 1:
        return (
          <div className="step-content">
            <h3>Amaç seçimi</h3>
            <p>Size uygun hukuki akışı başlatmak için bir seçenek belirleyin.</p>
            <div className={`option-card ${wizardData.amac === 'Yeni dilekçe oluştur' ? 'selected' : ''}`} onClick={() => setWizardData({...wizardData, amac: 'Yeni dilekçe oluştur'})}>
              <h4>Yeni dilekçe oluştur</h4>
              <p>Yeni bir resmi başvuru veya talep dilekçesi hazırlamak için ilerleyin.</p>
            </div>
            <div className={`option-card ${wizardData.amac === 'Gelen evrakı açıkla' ? 'selected' : ''}`} onClick={() => setWizardData({...wizardData, amac: 'Gelen evrakı açıkla'})}>
              <h4>Gelen evrakı açıkla</h4>
              <p>Size gelen resmi evrakın içeriğini sade bir dille açıklayalım.</p>
            </div>
            <div className={`option-card ${wizardData.amac === 'Savunma / cevap hazırla' ? 'selected' : ''}`} onClick={() => setWizardData({...wizardData, amac: 'Savunma / cevap hazırla'})}>
              <h4>Savunma / cevap hazırla</h4>
              <p>Karşı taraf iddialarına karşı savunma veya cevap metni oluşturun.</p>
            </div>
          </div>
        );
      case 2:
        return (
          <div className="step-content">
            <h3>Dilekçe türü seçimi</h3>
            <p>Talebiniz için en uygun dilekçe türünü işaretleyin.</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className={`option-card ${wizardData.tur === 'Kira' ? 'selected' : ''}`} onClick={() => setWizardData({...wizardData, tur: 'Kira'})}>
                <h4>Kira</h4>
                <p>Kiracı-kiralayan ilişkisi ve kira kaynaklı uyuşmazlıklar.</p>
              </div>
              <div className={`option-card ${wizardData.tur === 'Tüketici' ? 'selected' : ''}`} onClick={() => setWizardData({...wizardData, tur: 'Tüketici'})}>
                <h4>Tüketici</h4>
                <p>Ayıplı mal/hizmet, iade, bedel talebi ve hakem heyeti süreçleri.</p>
              </div>
              <div className={`option-card ${wizardData.tur === 'İş Hukuku' ? 'selected' : ''}`} onClick={() => setWizardData({...wizardData, tur: 'İş Hukuku'})}>
                <h4>İş Hukuku</h4>
                <p>İşçilik alacakları, fesih ve iş sözleşmesi uyuşmazlıkları.</p>
              </div>
              <div className={`option-card ${wizardData.tur === 'İcra' ? 'selected' : ''}`} onClick={() => setWizardData({...wizardData, tur: 'İcra'})}>
                <h4>İcra</h4>
                <p>Takip, ödeme emri, itiraz ve alacak-borç işlemleri.</p>
              </div>
            </div>
          </div>
        );
      case 3:
        return (
          <div className="step-content">
            <h3>Kişisel bilgiler</h3>
            <p>Başvuru sahibine ait temel kimlik ve iletişim bilgilerini girin.</p>
            <div className="form-group">
              <label>Ad Soyad</label>
              <input type="text" className="form-input" value={wizardData.kisisel.ad} onChange={e => setWizardData({...wizardData, kisisel: {...wizardData.kisisel, ad: e.target.value}})} />
            </div>
            <div className="form-group">
              <label>TC Kimlik No</label>
              <input type="text" className="form-input" value={wizardData.kisisel.tc} onChange={e => setWizardData({...wizardData, kisisel: {...wizardData.kisisel, tc: e.target.value}})} />
            </div>
            <div className="form-group">
              <label>Adres</label>
              <textarea className="form-input" value={wizardData.kisisel.adres} onChange={e => setWizardData({...wizardData, kisisel: {...wizardData.kisisel, adres: e.target.value}})} />
            </div>
          </div>
        );
      case 4:
        return (
          <div className="step-content">
            <h3>Karşı taraf bilgileri</h3>
            <p>Başvurunun yöneldiği kişi veya kurum bilgilerini ekleyin.</p>
            <div className="form-group">
              <label>Ad / Kurum</label>
              <input type="text" className="form-input" value={wizardData.karsi.ad} onChange={e => setWizardData({...wizardData, karsi: {...wizardData.karsi, ad: e.target.value}})} />
            </div>
            <div className="form-group">
              <label>Adres</label>
              <textarea className="form-input" value={wizardData.karsi.adres} onChange={e => setWizardData({...wizardData, karsi: {...wizardData.karsi, adres: e.target.value}})} />
            </div>
          </div>
        );
      case 5:
        return (
          <div className="step-content">
            <h3>Olay detayları</h3>
            <p>Olayı kısa, net ve kronolojik şekilde anlatın.</p>
            <div className="form-group">
              <label>Olay açıklaması</label>
              <textarea className="form-input" value={wizardData.olay.aciklama} onChange={e => setWizardData({...wizardData, olay: {...wizardData.olay, aciklama: e.target.value}})} />
            </div>
            <div className="form-group">
              <label>Tarih</label>
              <input type="date" className="form-input" value={wizardData.olay.tarih} onChange={e => setWizardData({...wizardData, olay: {...wizardData.olay, tarih: e.target.value}})} />
            </div>
          </div>
        );
      case 6:
        return (
          <div className="step-content">
            <h3>Talep Sonucu</h3>
            <p>Makamdan veya kurumdan tam olarak ne talep ettiğinizi belirtin.</p>
            <div className="form-group">
              <label>Talebiniz</label>
              <textarea className="form-input" placeholder="Örn: Fazlaya ilişkin haklarım saklı kalmak kaydıyla 50.000 TL'nin faiziyle tahsili..." value={wizardData.talep} onChange={e => setWizardData({...wizardData, talep: e.target.value})} />
            </div>
          </div>
        );
      default: return null;
    }
  };

  const renderWizardTabs = () => {
    const tabs = ['Amaç Seçimi', 'Dilekçe Türü', 'Kişisel Bilgiler', 'Karşı Taraf', 'Olay Detayları', 'Talep Sonucu'];
    return tabs.map((tab, idx) => (
      <div key={idx} className={`step-tab ${currentStep === idx + 1 ? 'active' : ''}`}>
        {idx + 1}. {tab}
      </div>
    ));
  };

  return (
    <>
      <div className="header-container">
        <div className="header-bar">
          <div className="logo" onClick={() => setMode('HOME')} style={{ cursor: 'pointer' }}>Dilekçe</div>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            {mode === 'CHAT' && messages.length > 0 && (
              <button 
                onClick={clearHistory}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(255, 77, 79, 0.5)',
                  color: '#ff4d4f',
                  borderRadius: '20px',
                  padding: '6px 14px',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 500,
                  transition: 'all 0.2s'
                }}
                onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255, 77, 79, 0.1)'}
                onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
              >
                Geçmişi Temizle
              </button>
            )}
            <button className="auth-btn">Oturum Aç/Kayıt Ol</button>
          </div>
        </div>
      </div>

      {mode === 'HOME' && (
        <div className="main-content">
          <div className="hero-titles">
            <h1>Sorununuzu Anlatın,</h1>
            <h2>Dilekçenizi Biz Yazalım.</h2>
          </div>

          <div className="input-wrapper">
            <div className="search-box">
              <input 
                type="text" 
                placeholder="Sorununuzu buraya yazın."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              <button className="submit-btn" onClick={handleSendFromHome}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
              </button>
            </div>
          </div>

          <div className="action-buttons" style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
            <button className="secondary-btn" onClick={() => setMode('WIZARD')}>
              Adım Adım Dilekçe Oluştur
            </button>
            {messages.length > 0 && (
              <button 
                className="secondary-btn" 
                onClick={() => setMode('CHAT')} 
                style={{ background: '#f0f0f0', color: '#333', border: '1px solid #ddd' }}
              >
                Önceki Sohbete Dön ({messages.length / 2 | 0} Soru)
              </button>
            )}
          </div>

          <div className="bottom-text">
            Sıfırdan resmi dilekçe oluşturun, size gönderilen belgelerin<br/>
            ne anlama geldiğini kolayca öğrenin ve karşı tarafın iddialarına<br/>
            karşı en güçlü resmi savunmanızı anında hazırlayın.
          </div>
        </div>
      )}

      {mode === 'WIZARD' && (
        <div className="wizard-container">
          <div className="wizard-header">
            <h2>Dilekçe Bilgileri</h2>
            <p>Adım adım ilerleyerek bilgileri tamamlayın. Sistem sizi kısa ve net bir hukuki başvuru akışında yönlendirir.</p>
          </div>

          <div className="wizard-card">
            <div className="stepper">
              <div className="stepper-header">
                <span>Adım {currentStep} / {totalSteps}</span>
                <span>{['Amaç Seçimi', 'Dilekçe Türü', 'Kişisel Bilgiler', 'Karşı Taraf', 'Olay Detayları', 'Talep Sonucu'][currentStep - 1]}</span>
              </div>
              <div className="progress-bar-bg">
                <div className="progress-bar-fill" style={{ width: `${(currentStep / totalSteps) * 100}%` }}></div>
              </div>
              <div className="step-tabs">
                {renderWizardTabs()}
              </div>
            </div>

            {renderWizardStep()}

            <div className="wizard-actions">
              {currentStep > 1 ? (
                <button className="btn-back" onClick={() => setCurrentStep(prev => prev - 1)}>Geri</button>
              ) : (
                <button className="btn-back" onClick={() => setMode('HOME')}>İptal</button>
              )}
              
              {currentStep < totalSteps ? (
                <button className="btn-next" onClick={() => setCurrentStep(prev => prev + 1)}>İleri</button>
              ) : (
                <button className="btn-next" onClick={handleWizardSubmit}>Dilekçeyi Üret</button>
              )}
            </div>
          </div>
        </div>
        </div>
      )}

      {mode === 'CHAT' && (
        <div className="chat-mode-container">
          <div className="messages-list">
            {messages.map(msg => {
              const renderMessageText = (text: string) => {
                const match = text.match(/(.*?)---DİLEKÇE BAŞLANGICI---([\s\S]*?)---DİLEKÇE BİTİŞİ---(.*)/s);
                if (match) {
                  return (
                    <>
                      {match[1].trim() && <div style={{ color: '#888', marginBottom: '16px', fontSize: '14px', fontStyle: 'italic' }}>{match[1].trim()}</div>}
                      <div style={{ whiteSpace: 'pre-wrap', color: 'inherit' }}>{match[2].trim()}</div>
                      {match[3].trim() && <div style={{ color: '#888', marginTop: '16px', fontSize: '14px', fontStyle: 'italic' }}>{match[3].trim()}</div>}
                    </>
                  );
                }
                return <div style={{ whiteSpace: 'pre-wrap' }}>{text}</div>;
              };

              return (
              <div key={msg.id} className={`msg-wrapper ${msg.sender}`}>
                <div className="msg-bubble">
                  {renderMessageText(msg.text)}
                  {msg.sender === 'ai' && (
                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid rgba(0,0,0,0.1)', display: 'flex', justifyContent: 'flex-end' }}>
                      <button 
                        onClick={() => exportToWord(msg.text)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          background: '#1a1a1a',
                          color: '#f8f9fa',
                          border: 'none',
                          borderRadius: '20px',
                          padding: '6px 14px',
                          fontSize: '13px',
                          cursor: 'pointer',
                          fontWeight: 500,
                          transition: 'all 0.2s'
                        }}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                          <polyline points="7 10 12 15 17 10"></polyline>
                          <line x1="12" y1="15" x2="12" y2="3"></line>
                        </svg>
                        Word Olarak İndir
                      </button>
                    </div>
                  )}
                </div>
                    </div>
                  )}
                </div>
              </div>
            )})}
            {isLoading && (
              <div className="msg-wrapper ai">
                <div className="msg-bubble">
                  <div className="typing">
                    <span></span><span></span><span></span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="chat-input-area">
            <div className="search-box" style={{ boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }}>
              <input 
                type="text" 
                placeholder="Cevap yazın veya yeni bir soru sorun..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => { if(e.key === 'Enter') handleSendFromHome(); }}
                disabled={isLoading}
              />
              <button className="submit-btn" onClick={handleSendFromHome} disabled={isLoading || !inputValue.trim()}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13"></line>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default App;

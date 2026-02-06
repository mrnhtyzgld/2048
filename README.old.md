# 2048 - AI Destekli Oyun

Modern, minimal tasarımlı 2048 oyunu. AI destekli otomatik oynatma ve stress test özelliği ile.

![2048 Game](https://img.shields.io/badge/Game-2048-orange)
![Docker](https://img.shields.io/badge/Docker-Ready-blue)
![Python](https://img.shields.io/badge/Backend-Python-green)

## 🏛️ Mimari

**Tüm oyun mantığı Python backend'de!** Frontend sadece görüntüleme yapar.

```
┌─────────────────┐     HTTP/JSON     ┌─────────────────────────┐
│    Frontend     │ ◄──────────────► │       Backend           │
│  (HTML/JS/CSS)  │                   │      (Python)           │
│                 │                   │                         │
│  - UI Render    │                   │  - Game Engine          │
│  - Event Handle │                   │  - Move Logic           │
│  - API Calls    │                   │  - AI Strategies (7)    │
│                 │                   │  - Session Management   │
└─────────────────┘                   │  - Score/Leaderboard    │
                                      │  - Stress Test          │
                                      └─────────────────────────┘
```

## 🎮 Özellikler

### Oyun Özellikleri
- ✅ **n×n Tahta Desteği** - 2×2'den 8×8'e kadar özelleştirilebilir tahta boyutu
- ✅ **7 Farklı AI Stratejisi** - Random, Corner, Greedy, Heuristic, Expectimax, MCTS, Snake
- ✅ **AI Otomatik Oynatma** - Tek hamle veya sürekli oynatma
- ✅ **Geri Alma (Undo)** - Sınırsız veya limitli geri alma
- ✅ **Hedef Sayı Seçimi** - 512, 1024, 2048, 4096, 8192 veya sınırsız
- ✅ **Otomatik Kaydetme** - Oyun durumu otomatik olarak kaydedilir
- ✅ **Stress Test** - AI stratejilerini karşılaştırma (CLI)

### Ayarlar
| Ayar | Açıklama |
|------|----------|
| 🔊 Ses Efektleri | Açma/kapama ve ses seviyesi |
| ✨ Animasyonlar | Açma/kapama ve hız (yavaş/normal/hızlı) |
| ↩️ Geri Alma | Açma/kapama ve limit (5/10/20/50/sınırsız) |
| 🤖 AI Hızı | Yavaş (1s) / Normal (500ms) / Hızlı (200ms) / Anlık (50ms) |
| 🎨 Tema | Aydınlık / Karanlık / Otomatik |
| 🌈 Renk Şeması | Klasik / Neon / Pastel / Monokrom |
| 💾 Otomatik Kaydetme | Oyun durumunu kaydetme |
| 💡 İpuçları | AI'ın önerdiği hamleyi gösterme |
| 📳 Titreşim | Mobil cihazlarda titreşim (birleşmelerde) |

### Kontroller
- **Klavye:** Ok tuşları veya WASD
- **Dokunmatik:** Ekranı kaydırma
- **Fare:** Tıkla ve sürükle
- **Kısayollar:**
  - `Ctrl+N` - Yeni oyun
  - `Ctrl+Z` - Geri al
  - `Esc` - AI'ı durdur

## 🚀 Kurulum

### Docker ile Çalıştırma (Önerilen)

```bash
# Projeyi klonlayın
git clone https://github.com/username/2048.git
cd 2048

# Docker ile başlatın
docker-compose up -d

# Tarayıcıda açın
open http://localhost:8080
```

### Manuel Kurulum

#### Backend
```bash
cd backend
pip install -r requirements.txt
python main.py
# Sunucu http://localhost:8000 adresinde çalışır
```

#### Frontend (ayrı sunucu)
```bash
cd frontend
# Herhangi bir HTTP sunucusu ile serve edin
python -m http.server 8080
# veya
npx serve .
```

## 🧪 Stress Test (AI Karşılaştırma)

UI olmadan, farklı AI stratejilerini karşılaştırmak için:

```bash
cd backend

# Hızlı test (5 oyun, her strateji)
python stress_test.py --mode quick

# Tam test (20 oyun, her strateji)  
python stress_test.py --mode full

# Karşılaştırma modu (en iyi 3 strateji)
python stress_test.py --mode compare

# Özel ayarlar
python stress_test.py --strategies heuristic expectimax mcts --games 50 --board-size 4 --workers 8

# Sonuçları dosyaya kaydet
python stress_test.py --mode full --output results.json
```

### Örnek Çıktı
```
╔══════════════════════════════════════════════════════════════════╗
║                    2048 AI STRESS TEST                            ║
╚══════════════════════════════════════════════════════════════════╝

Testing: heuristic (20 games, 4x4 board)
████████████████████████████████████████ 100%

┌─────────────┬───────────┬──────────┬──────────┬──────────┬─────────────┐
│ Strategy    │ Avg Score │ Max Tile │ Win Rate │ Avg Move │ Avg Time    │
├─────────────┼───────────┼──────────┼──────────┼──────────┼─────────────┤
│ heuristic   │ 24,532    │ 2048     │ 75.0%    │ 1,234    │ 2.3s        │
│ expectimax  │ 28,156    │ 4096     │ 85.0%    │ 1,456    │ 8.7s        │
│ mcts        │ 21,890    │ 2048     │ 65.0%    │ 1,123    │ 12.4s       │
│ greedy      │ 15,234    │ 1024     │ 40.0%    │ 892      │ 0.8s        │
│ corner      │ 12,456    │ 1024     │ 30.0%    │ 756      │ 0.5s        │
│ snake       │ 18,234    │ 2048     │ 55.0%    │ 1,045    │ 0.6s        │
│ random      │ 2,345     │ 256      │ 0.0%     │ 234      │ 0.1s        │
└─────────────┴───────────┴──────────┴──────────┴──────────┴─────────────┘
```

## 🏗️ Proje Yapısı

```
2048/
├── frontend/                 # Web arayüzü (sadece görüntüleme)
│   ├── index.html           # Ana HTML dosyası
│   ├── styles.css           # CSS stilleri
│   ├── js/
│   │   ├── utils.js         # Yardımcı fonksiyonlar
│   │   ├── sounds.js        # Ses yöneticisi
│   │   ├── settings.js      # Ayarlar yöneticisi
│   │   ├── game.js          # State holder (API'den alır)
│   │   ├── ui.js            # UI render
│   │   ├── api.js           # Backend API istemcisi
│   │   └── main.js          # Ana uygulama + AI Controller
│   ├── nginx.conf           # Nginx yapılandırması
│   └── Dockerfile           # Frontend Docker dosyası
│
├── backend/                  # Python backend (TÜM MANTIK BURADA)
│   ├── main.py              # FastAPI uygulaması + API endpoints
│   ├── game_engine.py       # Oyun motoru (move, merge, state)
│   ├── ai_strategies.py     # 7 AI stratejisi
│   ├── stress_test.py       # CLI stress test aracı
│   ├── requirements.txt     # Python bağımlılıkları
│   └── Dockerfile           # Backend Docker dosyası
│
├── docker-compose.yml       # Docker Compose yapılandırması
└── README.md                # Bu dosya
```

## 🤖 AI Stratejileri

| Strateji | Açıklama | Performans | Hız |
|----------|----------|------------|-----|
| **random** | Rastgele hamle | ⭐ | ⚡⚡⚡⚡⚡ |
| **corner** | Köşe odaklı | ⭐⭐ | ⚡⚡⚡⚡ |
| **greedy** | Açgözlü (max merge) | ⭐⭐⭐ | ⚡⚡⚡⚡ |
| **snake** | Yılan deseni | ⭐⭐⭐ | ⚡⚡⚡⚡ |
| **heuristic** | Çok faktörlü değerlendirme | ⭐⭐⭐⭐ | ⚡⚡⚡ |
| **expectimax** | Olasılıksal ağaç arama (depth=3) | ⭐⭐⭐⭐⭐ | ⚡⚡ |
| **mcts** | Monte Carlo simülasyonu (100 sim) | ⭐⭐⭐⭐ | ⚡ |

### Heuristic Strateji Detayları
- **Boş hücre sayısı** (weight: 2.7)
- **Monotonluk** - Satır/sütunlarda sıralı değerler
- **Düzgünlük** - Komşu hücreler arası fark
- **Max tile köşede** - En büyük taşı köşede tutma

### Expectimax
- Derinlik: 3 (ayarlanabilir)
- Rastgele tile olasılıkları: %90 (2), %10 (4)
- Pruning ile optimizasyon

### MCTS
- 100 simülasyon/hamle
- UCB1 seçim kriteri
- Random rollout policy

## 📡 API Endpoints

| Endpoint | Method | Açıklama |
|----------|--------|----------|
| `/api/health` | GET | Sağlık kontrolü |
| `/api/game/init` | POST | Yeni oyun başlat |
| `/api/game/move` | POST | Hamle yap |
| `/api/game/undo` | POST | Geri al |
| `/api/game/valid-moves` | POST | Geçerli hamleleri al |
| `/api/ai/move` | POST | AI hamle önerisi al |
| `/api/ai/auto-play` | POST | AI ile tam oyun oyna |
| `/api/ai/strategies` | GET | Mevcut stratejileri listele |
| `/api/scores` | POST | Skor kaydet |
| `/api/leaderboard` | GET | Skor tablosu |
| `/api/stats` | GET | İstatistikler |

### Örnek API Kullanımı

```bash
# Yeni oyun başlat
curl -X POST http://localhost:8000/api/game/init \
  -H "Content-Type: application/json" \
  -d '{"size": 4, "target": 2048}'

# Hamle yap
curl -X POST http://localhost:8000/api/game/move \
  -H "Content-Type: application/json" \
  -d '{"session_id": "xxx", "direction": "up"}'

# AI hamle al
curl -X POST http://localhost:8000/api/ai/move \
  -H "Content-Type: application/json" \
  -d '{"session_id": "xxx", "strategy": "heuristic"}'
```

## 🎯 Yapılacaklar

- [x] Tüm oyun mantığını backend'e taşı
- [x] 7 AI stratejisi implement et
- [x] Stress test CLI aracı
- [ ] Neural Network tabanlı AI
- [ ] WebSocket ile real-time güncelleme
- [ ] Çoklu oyuncu modu
- [ ] Online skor tablosu (database)
- [ ] PWA desteği (offline çalışma)
- [ ] Oyun tekrarı (replay) özelliği
- [ ] Daha fazla tema ve renk şeması

## 📝 Lisans

MIT License

## 🤝 Katkıda Bulunma

1. Fork yapın
2. Feature branch oluşturun (`git checkout -b feature/amazing-feature`)
3. Commit yapın (`git commit -m 'Add amazing feature'`)
4. Push yapın (`git push origin feature/amazing-feature`)
5. Pull Request açın

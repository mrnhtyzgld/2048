# 2048

## Kurulum

### Docker (Önerilen)

```bash
docker compose up -d
```

Tarayıcıda aç: http://localhost:8080

### Manuel

```bash
# Backend
cd backend
pip install -r requirements.txt
python main.py

# Frontend (ayrı terminal)
cd frontend
python -m http.server 8080
```

## Stress Test

```bash
cd backend

# Hızlı test
python stress_test.py --mode quick

# Tam test
python stress_test.py --mode full

# Özel
python stress_test.py --strategies heuristic expectimax --games 50
```

## API Endpoints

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

### Örnek

```bash
# Yeni oyun
curl -X POST http://localhost:8000/api/game/init \
  -H "Content-Type: application/json" \
  -d '{"size": 4, "target": 2048}'

# Hamle
curl -X POST http://localhost:8000/api/game/move \
  -H "Content-Type: application/json" \
  -d '{"session_id": "xxx", "direction": "up"}'
```

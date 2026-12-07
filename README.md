# EXIMERA Manufacturer Portal

Üretici tedarik portalı — Next.js 16 + SQLite (portal) + PostgreSQL (CORE).

## Hızlı başlangıç

```bash
npm install
python3 -m venv .venv && .venv/bin/pip install pgserver   # ilk kurulum
cp .env.example .env.local
npm run deploy
```

Uygulama `http://localhost:3000` adresinde açılır.

Kurulum, operasyon komutları, mimari ve doğrulama raporu için: **[DEPLOYMENT.md](DEPLOYMENT.md)**

## Faz dokümanları

- `docs/FAZ-0-ANALIZ.md` — mimari analiz
- `docs/FAZ-1-TEKNIK-TASARIM.md` — teknik tasarım
- `docs/FAZ-1-TEST-RAPORU.md` — test ve teslim raporu

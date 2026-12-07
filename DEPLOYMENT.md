# EXIMERA Manufacturer Portal — Deployment

Bu depo, EXIMERA üretici portalının (FAZ 1) çalışır production kurulumudur.
Bu doküman sistemin nasıl ayağa kaldırıldığını ve doğrulandığını açıklar.

## Mimari

| Katman | Teknoloji | Konum |
|---|---|---|
| Portal uygulaması | Next.js 16.4.6 (App Router, standalone) | `src/` |
| Üretici veritabanı | SQLite (better-sqlite3) + Drizzle ORM | `data/eximera-manufacturer.db` |
| Merkezi CORE veritabanı | PostgreSQL 16 (gömülü, `pgserver`) | `data/pg` → `127.0.0.1:55432/app_db` |
| Belge depolama | Dosya sistemi | `storage/manufacturer/…` |

Portal veritabanı CORE'dan bağımsızdır (bilinçli mimari karar, bkz. `docs/FAZ-0-ANALIZ.md`).
CORE PostgreSQL'e yalnızca `/api/health` bağlanır.

## Gereksinimler

- Node.js ≥ 20 (bu kurulumda 22.22.3 ile test edildi)
- Python 3 (yalnızca gömülü PostgreSQL ikili dosyalarını sağlamak için)

Sistem PostgreSQL'i veya root yetkisi olmayan ortamlar için gömülü PostgreSQL
kullanılır; ikili dosyalar `pgserver` Python paketinden gelir.

## Tek komutla ayağa kaldırma

```bash
npm install                       # bağımlılıklar (better-sqlite3 prebuild ile gelir)
python3 -m venv .venv             # yalnızca ilk kurulumda
.venv/bin/pip install pgserver     # yalnızca ilk kurulumda
cp .env.example .env.local         # değerleri ortama göre düzenleyin
npm run deploy                     # CORE PostgreSQL + build + sunucu
```

`npm run deploy` şunları yapar:

1. `scripts/postgres.mjs ensure-db` → gömülü PostgreSQL'i ve `app_db`'yi hazırlar
2. `next build` → standalone production çıktısı üretir
3. `scripts/start.mjs` → ortam değişkenlerini yükler, statik varlıkları kopyalar ve
   `.next/standalone/server.js` ile `0.0.0.0:3000` üzerinde servis eder

## Ortam değişkenleri

| Değişken | Zorunlu | Açıklama |
|---|---|---|
| `MANUFACTURER_DATABASE_PATH` | Hayır | SQLite dosyası (varsayılan `./data/eximera-manufacturer.db`) |
| `DATABASE_URL` | Hayır | CORE PostgreSQL bağlantısı. Boşsa portal çalışır; `/api/health` `not_configured` döner |
| `PORT` | Hayır | Varsayılan `3000` |
| `NODE_ENV` | — | Production'da `production` (oturum cookie'leri `Secure` olur) |

`DATABASE_URL` **zorunlu değildir**: `next build` ve tüm portal akışları CORE olmadan
da çalışır (bu, orijinal sürümde deploy'u kıran hataydı).

## Operasyon komutları

```bash
npm start          # mevcut build'i servis et (CORE PG'yi de ayağa kaldırır)
npm run dev        # geliştirme sunucusu (0.0.0.0:3000)
npm run build      # standalone production build
npm run db:status  # CORE PostgreSQL durumu
npm run db:start   # CORE PostgreSQL + app_db
npm run db:stop    # CORE PostgreSQL'i durdur
npm run db:reset   # portal SQLite'ını sıfırla (sonraki istekte yeniden kurulur)
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
```

## Sağlık uç noktaları

```
GET /api/health               → CORE PostgreSQL durumu
GET /api/manufacturer/health  → SQLite: WAL, foreign_keys, migration sürümü
```

Örnek:

```json
{"ok":true,"portal":"manufacturer","core":{"configured":true,"connected":true,"status":"ok"}}
{"ok":true,"portal":"manufacturer","database":{"connected":true,"file":"eximera-manufacturer.db","journalMode":"wal","foreignKeys":true,"migrationVersion":1}}
```

## İlk kullanım

1. `http://<host>:3000/` → tanıtım sayfası
2. `Başvuru oluştur` (`/uretici/kayit`) → ilk üretici + organizasyon + owner üyeliği oluşur
3. `/uretici/giris` → panele giriş
4. Panelden davet göndererek ek roller (Production Manager vb.) atanır

Veritabanı boşken ilk istekte migration `1 — manufacturer_foundation` otomatik
uygulanır ve 9 sistem rolü + 46 izin seed edilir.

## Doğrulanan testler

Aşağıdakiler çalışan sistem üzerinde uçtan uca doğrulandı:

| Test | Sonuç |
|---|---|
| `npm run build` (production) | Başarılı, tüm route'lar üretildi |
| `/api/health`, `/api/manufacturer/health` | 200, migration v1, WAL + foreign keys |
| Üretici kaydı | 201, organizasyon/profil/owner üyeliği oluştu |
| Giriş / oturum | 200, kullanıcı + organizasyon + 46 izin döndü |
| CSRF'siz mutasyon | 403 `CSRF_VALIDATION_FAILED` |
| CSRF'li profil güncelleme | 200 |
| Production Manager daveti + kabulü | Başarılı, doğru organizasyon/rol |
| RBAC kısıtı (PM) | `audit.read`, `users.read` → 403 |
| Çoklu kiracı izolasyonu | İkinci org yalnızca kendi verisini gördü; cross-tenant PATCH → 404 |
| Oturumsuz panel erişimi | 307 → `/uretici/giris` |
| Cross-site POST / non-JSON gövde | 403 / 415 |
| Preview proxy (özel host + `x-forwarded-*`) | 200, same-origin mutasyon kabul edildi |
| Statik varlıklar (CSS) | 200 |

## Notlar

- `data/pg`, `data/*.db*, .venv` sürüm kontrolüne dahil edilmez (çalışma zamanı verisi).
- Deploy edilen sunucuda oturum cookie'leri `Secure` olduğundan HTTPS üzerinden
  erişilmelidir; `127.0.0.1` üzerinde curl ile test ederken cookie'ler elle taşınmalıdır.
- Üretimde gerçek PostgreSQL kullanılacaksa yalnızca `DATABASE_URL` verilmesi yeterlidir;
  gömülü sunucu adımı atlanabilir.

## Önizleme modu giriş akışı (referans uygulama ile birebir)

Akış üç katmandır ve istemci **çerez durumuna karar vermez**:

```
[İstemci]  auth-forms.tsx (login)  →  client-auth.ts (localStorage + token çerezi)
                │ POST (relative URL, aynı origin)
[API]      src/app/api/manufacturer/auth/login/route.ts
                │ scrypt + timingSafeEqual, sha256 jti
[Çekirdek] src/lib/manufacturer/session.ts   (oturum motoru)
           src/lib/manufacturer/crypto.ts    (şifre özeti)
[Veri]     SQLite: users, user_sessions, auth_nonces
```

**İstemci (`login`)**: `POST /api/manufacturer/auth/login` → `data.token` alınır →
`rememberAuthPayload()` token'ı **localStorage**'a ve `eximera_mp_token` çerezine
yazar → `window.location.assign()` ile **tam sayfa** gezinme. Hata varsa mesaj
gösterilir. `document.cookie` üzerinden oturum çerezi sorgulanmaz (HttpOnly).

**Token köprüsü (`eximera_mp_token`)**: `HttpOnly` oturum çerezi iframe'de
düşerse, sunucu panel isteğinde bu çerezi okuyup oturumu yine de çözer. Böylece
ilk istekte panel açılır; geri dönme döngüsü oluşmaz. Değer her zaman veritabanına
karşı doğrulanır.

**Taşıyıcı sırası (sunucu)**: `eximera_mp_session` çerezi → `Authorization: Bearer`
→ `X-Auth-Token`. Panel guard'ı ek olarak `eximera_mp_token` çerezini dener.

**Oturum motoru**: `createSession()` 32 baytlık rastgele token üretir; DB'de yalnız
`sha256(token)` (jti) saklanır. Çözme koşulu: iptal edilmemiş (`revoked_at` boş) +
süresi dolmamış + kullanıcı/organizasyon aktif. Ömür **7 gün**.

**Şifre özeti**: `scrypt$N$r$p$salt$hash`; doğrulama `timingSafeEqual` ile
sabit-zamanlı. Kullanıcı bulunamasa bile sahte bir scrypt çalıştırılır (zaman
analizine karşı). Ham şifre hiçbir yere yazılmaz.

**İstemci kapısı**: `AuthGuard` localStorage'daki token'a bakar; yoksa tam sayfa
olarak `/uretici/giris?next=…` adresine gider. Token varsa panel render olur ve
`authFetch()` her isteğe `Authorization: Bearer` + `X-Auth-Token` ekler.

### Tanı: /api/manufacturer/auth/trace

Önizleme proxy'si `Host` ve `x-forwarded-proto` başlıklarını yeniden yazdığı için
sunucu, tarayıcının gerçekte hangi şemayla geldiğini kendi başına bilemez. Giriş
sorunlarını tahminle değil ölçümle çözmek için tanı ucu eklendi:

```
GET  /api/manufacturer/auth/trace    → son 80 olay + bu isteğin taşıma bilgileri
POST /api/manufacturer/auth/trace    → kaydı temizler
```

Kaydedilenler (çerez **değerleri asla** yazılmaz, yalnız adları):

- `secureCookies` — `Secure` bayrağı veriliyor mu (çerez düşmesinin ana nedeni)
- `origin` / `xfp` / `host` — proxy'nin ne gönderdiği
- `fetchSite` / `fetchMode` / `fetchDest` — istek üçüncü taraf iframe'den mi geliyor
- `cookies` — tarayıcının geri gönderdiği çerez **adları**
- `login.ok` ve `panel.session.ok|missing` olayları

Kayıt dosyası: `data/auth-trace.log` (git'te tutulmaz).

## Kimlik doğrulama mimarisi (v2)

### Çerez görünürlüğü ve giriş akışı

Oturum çerezi (`eximera_mp_session`) `HttpOnly`'dir: JavaScript onu **okuyamaz**.
Bu yüzden "çerez kabul edildi mi?" sorusu `document.cookie` ile
cevaplanamaz — öyle yapıldığında her başarılı giriş "çerez düştü" sanılıp
handoff'a sapıyor, handoff Route Handler'ı tarayıcı gezinmesinde HTML/redirect
döndürdüğü için giriş bozuk görünüyordu.

Çözüm, sır içermeyen ikinci bir çerezdir:

| Çerez | Amaç | Bayraklar |
|---|---|---|
| `eximera_mp_session` | gerçek oturum token'ı | `HttpOnly`, `Secure`, `SameSite=None`, `Partitioned` |
| `eximera_mp_csrf` | double-submit CSRF | `HttpOnly`, `Secure`, `SameSite=None`, `Partitioned` |
| `eximera_mp_auth` | "giriş yapıldı" işareti (JS okur) | `Secure`, `SameSite=None`, **HttpOnly değil**, **Partitioned değil** |

İşaret çerezi `Partitioned` **değildir**, böylece üçüncü taraf iframe'de oturum
çerezi düşse bile hayatta kalır ve sunucuya "tarayıcı kimliği doğrulandı ama
oturumu kaybetti" bilgisini verir — handoff tam bu durum için vardır.

Giriş sonrası gezinme **her zaman tam sayfa** yapılır (`window.location.assign`).
`router.push` ile yapılan istemci geçişi RSC yükü bekler; redirect veya HTML
dönen bir yanıt bu yükü geçersiz kılar.


Giriş sistemi, barındırılan önizleme/iframe ortamlarında çerez engellendiğinde de
çalışacak şekilde yeniden kuruldu.

### Taşıyıcı zinciri

Her istekte kimlik şu sırayla çözülür:

1. `eximera_mp_session` çerezi
2. `Authorization: Bearer <token>`
3. `X-Auth-Token: <token>`

Böylece üçüncü taraf çerezleri engellendiğinde (iframe önizleme) oturum başlık
token'ı ile devam eder. Token ayrıca localStorage'da tutulur
(`eximera_mp_token`) ve `lib/manufacturer/client-auth.ts` içindeki `authFetch()`
her isteğe ekler.

### Çerez stratejisi

| Ortam | SameSite | Secure | Partitioned |
|---|---|---|---|
| HTTPS (production) | `None` | ✓ | ✓ (CHIPS) |
| HTTP localhost | `Lax` | — | — |

`SameSite=Strict` kullanılmıyor: cross-site navigasyonda çerez düşürüldüğü için
giriş sonrası kullanıcı tekrar giriş ekranına atılıyordu.
`COOKIE_SECURE=true/false` ile zorlanabilir.

### Handoff (korumalı sayfa geçişi)

Panel sunucu tarafında render edilir ve yalnızca çerezi okuyabilir. Çerez
engelliyse:

1. İstemci `/api/manufacturer/auth/me` çağırır (`handoff: true`)
2. Sunucu 120 saniyelik **tek kullanımlık** nonce üretir (DB'de yalnızca sha256 özeti)
3. `/api/manufacturer/auth/claim` nonce'u çerez oturumuna çevirir, nonce tüketilir

`SessionBridge` bileşeni bu zinciri otomatik yürütür; kullanıcı müdahalesi gerekmez.

### Brute-force koruması

- Başarısız denemeler `users.failed_login_count` içinde sayılır
- 5 hatalı denemede hesap 15 dakika kilitlenir → `423 ACCOUNT_TEMPORARILY_LOCKED`
- Bilinmeyen e-postalarda da scrypt çalıştırılır (zamanlama sızıntısını önler)
- Ayrıca IP tabanlı sabit pencereli rate limit → `429 RATE_LIMITED`

### Oturum iptali

Logout `revoked_at` işaretler (kayıt silinmez, audit korunur) ve hem çerez hem
başlık token'ını iptal eder. İptal edilmiş oturum anında `401` döner.

### Yeni uç noktalar

| Uç | İşlev |
|---|---|
| `POST /api/manufacturer/auth/me` | Çerez → Bearer → X-Auth-Token sırasıyla kimlik çözer, handoff jetonu üretir |
| `POST /api/manufacturer/auth/claim` | Tek kullanımlık nonce'u oturuma çevirir |
| `GET /api/manufacturer/auth/claim` | Tanı: hangi taşıyıcı geldi, oturum çözüldü mü |

### Doğrulanan testler

| Test | Sonuç |
|---|---|
| Migration v2 (revoked_at, sayaçlar, auth_nonces) | Mevcut veritabanına uygulandı |
| Login → `token` + `expiresAt` döner | ✓ |
| Çerez yok, yalnız `Bearer` / `X-Auth-Token` | 200 |
| Çerez yok, kimlik yok | 401 |
| Handoff: nonce üret → claim → panel | 200 |
| Aynı nonce ikinci kez | 410 |
| 5 hatalı parola → hesap kilidi | 423 |
| Logout → çerez ve token iptali | 401 / 401 |
| CSRF'siz PATCH | 403 |
| Kısıtlı rol (Production Manager) | `audit-logs`, `users` → 403 |
| Tüm panel sayfaları (çerezle) | 200 |

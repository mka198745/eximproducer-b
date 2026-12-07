# EXIMERA Manufacturer Portal — FAZ 0 Analizi

## 1. Mevcut durum

- Next.js `16.4.6`, React `19.2.6`, TypeScript `5.9.3` App Router iskeleti mevcut.
- `src/db/index.ts` yalnızca PostgreSQL `pg` havuzu ve Drizzle bağlantısı içeriyor.
- `src/db/schema.ts` boş; authentication, RBAC, organizasyon veya üretici modülü bulunmuyor.
- `/api/health` mevcut PostgreSQL bağlantısını doğruluyor.
- Standalone ayarı ve Manufacturer Portal route yapısı henüz mevcut değil.
- Çalışma ortamında Node.js `22.23.4` gözlemlendi. Hedef production sürümü kullanıcı şartnamesindeki Node.js `24.23.0` olmalıdır.

## 2. Mimari karar

Manufacturer Portal, merkezi uygulamanın PostgreSQL bağlantısından ayrılır:

- Üretici veritabanı: `data/eximera-manufacturer.db`
- ORM: Drizzle ORM + `better-sqlite3`
- Bağlantı: `src/lib/manufacturer-db/index.ts`
- Şema: `src/lib/manufacturer-db/schema.ts`
- Migration: portal içinde sürümlenen, transaction destekli bağımsız migration runner
- Ana PostgreSQL: yalnızca merkezi/çekirdek sistem sorumluluğunda kalır
- Portal kodunun başka bir portal veritabanına bağlantı açması yasaklanır

Bu ayrım, mevcut `/api/health` davranışını bozmaz. Üretici sağlığı ayrıca `/api/manufacturer/health` üzerinden izlenir.

## 3. Authentication ve organizasyon izolasyonu

- Parolalar Node.js `scrypt` ile tuzlanmış ve timing-safe karşılaştırmayla doğrulanır.
- Oturum tokenı 256 bit rastgele üretilir; veritabanında yalnızca SHA-256 özeti saklanır.
- Oturum cookie'si `HttpOnly`, `SameSite=Strict`, production'da `Secure` olur.
- Aktif organizasyon session kaydından çözülür. API gövdesindeki `organizationId` yetki kanıtı kabul edilmez.
- Repository fonksiyonları `TenantContext` alır ve tüm sorgulara session organizasyonunu uygular.
- RBAC kontrolleri route/service seviyesinde yapılır; menü gizleme tek başına güvenlik sayılmaz.
- CSRF için SameSite cookie, Origin/Sec-Fetch-Site kontrolü ve oturumlu mutasyonlarda double-submit token kullanılır.
- Login ve hassas API'lerde veritabanı destekli sabit pencereli rate limit uygulanır.

## 4. Entegrasyon modeli

Merkezi EXIMERA CORE ile iletişim yalnızca imzalı ve sürümlü API olayları üzerinden tasarlanır:

`CORE → güvenli API → veri filtreleme/anonimleştirme → Manufacturer API → SQLite`

`Manufacturer Portal → yetki kontrolü → güvenli API → CORE`

Her olayda kaynak, hedef, idempotency key, referans, durum, deneme sayısı, hata ve zaman bilgileri tutulur. Alıcı kimliği, EXIMERA satış fiyatı, kâr marjı ve diğer tedarikçi verileri portal şemasına aktarılmaz. FAZ 1 yalnızca altyapı tablolarını ve sağlık/entegrasyon sınırını kurar; ticari senkronizasyon sonraki fazlardadır.

## 5. Dosya depolama

Dosyalar BLOB olarak SQLite'a yazılmaz. FAZ 1'de bağımsız `storage/manufacturer/organizations/{organizationId}/...` yolu ve güvenli dosya metadata sözleşmesi tanımlanır. Fiziksel yükleme/indirme servisleri belge modülüyle FAZ 2'de etkinleşir; dosyalar public klasöre konulmaz.

## 6. MySQL geçiş stratejisi

- İş kuralları repository/service katmanında tutulur.
- SQLite'a özgü pragma ve bağlantı ayarları yalnızca database adapter içinde kalır.
- Kimlikler taşınabilir metin UUID'lerdir.
- Migration sürümleri `migration_history` içinde izlenir.
- JSON alanlar metin/JSON moduyla ayrıştırılır.
- Sorgular organization scope ve açık kolon seçimleriyle yazılır.
- MySQL'e geçişte aynı migration sürümleme yaklaşımı, transaction ve foreign-key sözleşmeleri korunur.

## 7. Çakışma riskleri ve önlemler

| Risk | Önlem |
|---|---|
| Ana PostgreSQL sağlık kontrolü ile üretici DB'sinin karışması | Ayrı bağlantı ve health endpoint |
| Native SQLite modülünün Next.js bundle içine alınması | `serverExternalPackages: ["better-sqlite3"]` |
| Development hot reload'da çoklu bağlantı | Global connection cache |
| Alıcı veya ticari sır sızıntısı | Ayrı şema; integration payload allowlist yaklaşımı |
| Session üzerinden organization IDOR | Tüm tenant repository metotlarında zorunlu organization scope |
| Production'da migration dosyasının bulunamaması | Migration tanımlarını TypeScript modülü olarak uygulama ile paketleme |
| Node sürüm farkı | Production'da Node.js 24.23.0 doğrulaması; native bağımlılığın aynı ortamda build edilmesi |

## 8. FAZ 1 kapsamı

1. Bağımsız SQLite bağlantısı ve WAL ayarları
2. Sürümlü ilk migration ve sistem RBAC seed'i
3. Scrypt parola, session ve brute-force koruması
4. Kayıt, giriş, çıkış, davet kabulü
5. Organizasyon profil servisi
6. Kullanıcı/rol/davet yönetimi
7. Audit, security event ve idempotency altyapısı
8. Türkçe responsive portal kabuğu ve temel yönetim ekranları
9. Organizasyon ve rol bazlı API testleri
10. Standalone ve production build doğrulaması
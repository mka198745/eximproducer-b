# EXIMERA Manufacturer Portal — FAZ 1 Test ve Teslim Raporu

## Tamamlanan kapsam

- Bağımsız SQLite veritabanı ve Drizzle ORM bağlantısı
- Sürümlü migration runner ve RBAC seed mekanizması
- Scrypt parola hashleme, opaque session token ve güvenli cookie
- Kayıt, giriş, çıkış, session ve davet kabul API'leri
- Organizasyon profili ve kullanıcı/rol/davet yönetimi
- Merkezi `TenantContext`, backend RBAC ve organizasyon izolasyonu
- CSRF, Origin/Sec-Fetch-Site, JSON content-type ve rate limit kontrolleri
- Audit log, security event, idempotency ve integration event tabloları
- Türkçe responsive portal kabuğu ve FAZ 1 yönetim ekranları
- Standalone, güvenlik header'ları ve `better-sqlite3` external package ayarı

## Veritabanı değişiklikleri

Dosya: `data/eximera-manufacturer.db`

Migration: `1 — manufacturer_foundation`

Tablolar:

- organizations
- manufacturer_profiles
- users
- organization_users
- roles
- permissions
- role_permissions
- user_sessions
- invitations
- audit_logs
- security_events
- rate_limit_buckets
- external_systems
- integration_events
- idempotency_records
- system_settings
- migration_history

SQLite doğrulaması:

- `journal_mode=wal`
- `busy_timeout=5000`
- `foreign_keys=ON`
- `synchronous=NORMAL`

## Gerçekleştirilen testler

| Test | Sonuç |
|---|---|
| `/api/manufacturer/health` | 200; migration v1, WAL ve foreign keys aktif |
| Üretici kaydı | 201; kullanıcı, organizasyon, profil ve owner üyeliği oluştu |
| Session doğrulama | 200; kullanıcı, organizasyon, rol ve izinler döndü |
| Organizasyon profili okuma/güncelleme | Başarılı; session organizasyonuna uygulandı |
| CSRF token olmadan profil güncelleme | 403 `CSRF_VALIDATION_FAILED` |
| İkinci organizasyon kaydı ve veri okuma | Yalnızca ikinci organizasyonun verisi döndü |
| Production Manager daveti ve kabulü | Başarılı; doğru organizasyon ve rol atandı |
| Production Manager izinleri | `finance.read=false`, `audit.read=false`, `organization.update=false` |
| Production Manager audit API erişimi | 403 `FORBIDDEN` |
| Public sayfalar | `/`, giriş, kayıt ve davet sayfaları 200 |
| Korumalı sayfalar | Genel bakış, firma, kullanıcılar, ayarlar ve audit 200 |
| TypeScript | `tsc --noEmit` başarılı |
| ESLint | `eslint .` başarılı |

Test için oluşturulan yerel SQLite verileri teslim öncesinde temizlenmiştir. Migration ve seed mekanizması ilk çalıştırmada veritabanını yeniden oluşturur.

## Güvenlik notları

- Organizasyon kimliği request body/query üzerinden kabul edilmez; session üzerinden çözülür.
- Oturum ve davet tokenlarının açık hali veritabanına yazılmaz.
- Menü filtreleme dışında her API route backend permission kontrolü yapar.
- Production Manager rolünde finans ve audit izinleri bulunmaz.
- Finance Manager rolünde üretim yönetimi izni bulunmaz.
- Son aktif Manufacturer Owner'ın rolünün/durumunun değiştirilmesi engellenir.
- Alıcı kimliği, EXIMERA satış fiyatı, kâr marjı ve diğer üretici alanlarına ait kolon bulunmaz.
- API hatalarında beklenmeyen exception detayları istemciye döndürülmez.
- Hassas belgeler `public` altında tutulmaz; storage dosyaları git dışındadır.

## Bilinen sınırlar ve sonraki fazlar

- Davet bağlantısı üretilir ancak e-posta gönderim servisi henüz bağlı değildir; bağlantı yetkili kullanıcı tarafından güvenli kanal ile iletilmelidir.
- KYC, yasal belge yükleme, sertifika takibi ve fabrika denetimi FAZ 2 kapsamındadır.
- Merkezi EXIMERA CORE ticari senkronizasyonu FAZ 4 ve sonraki entegrasyon işlerindedir.
- FAZ 1'de integration event/idempotency altyapısı vardır; CORE endpoint sözleşmesi ve imzalı webhook doğrulaması henüz etkin değildir.
- Test ortamı Node.js `22.23.4` kullanmaktadır. Hedef production Node.js `24.23.0` sürümü ve native `better-sqlite3` build'i deployment sırasında ayrıca doğrulanmalıdır.
- CloudLinux 8 / Passenger deployment için `output: "standalone"` ve `serverExternalPackages` ayarlanmıştır. Uygulama dizini ve `data`/`storage` yolları Passenger kullanıcısına yazılabilir olmalıdır.

## Önemli dosyalar

- `src/lib/manufacturer-db/index.ts`
- `src/lib/manufacturer-db/schema.ts`
- `src/lib/manufacturer-db/migrations/0001_initial.ts`
- `src/lib/manufacturer-db/migration-runner.ts`
- `src/lib/manufacturer-db/seed.ts`
- `src/lib/manufacturer/session.ts`
- `src/lib/manufacturer/security.ts`
- `src/lib/manufacturer/permissions.ts`
- `src/modules/manufacturer/auth/service.ts`
- `src/modules/manufacturer/organization/service.ts`
- `src/components/manufacturer/portal-shell.tsx`
- `src/app/(manufacturer-portal)/uretici/**`
- `src/app/api/manufacturer/**`
- `docs/FAZ-0-ANALIZ.md`
- `docs/FAZ-1-TEKNIK-TASARIM.md`
- `next.config.ts`

## FAZ 1 sonrası

FAZ 2'ye geçilmeden önce kullanıcı onayı beklenir. Sonraki faz kapsamı: firma onboarding adımları, KYC, yasal belge kasası, güvenli dosya yükleme/indirme, sertifika geçerlilik takibi, fabrika kayıtları ve 25 kriterli fabrika denetimi.
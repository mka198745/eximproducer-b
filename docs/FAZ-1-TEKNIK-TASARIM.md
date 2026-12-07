# EXIMERA Manufacturer Portal — FAZ 1 Teknik Tasarım

## Modül sınırları

```text
src/app/(manufacturer-portal)/uretici
  giris, kayit, davet
  panel/genel-bakis
  panel/firma
  panel/kullanicilar
  panel/ayarlar
src/app/api/manufacturer
  auth, organization, sessions, audit-logs, health
src/modules/manufacturer
  organization, users, audit
src/lib/manufacturer-db
  schema, migrations, seed, connection
src/lib/manufacturer
  auth, security, validation, http, permissions
```

## Veritabanı sözleşmesi

- Dosya: `MANUFACTURER_DATABASE_PATH` veya varsayılan `data/eximera-manufacturer.db`
- `journal_mode=WAL`
- `busy_timeout=5000`
- `foreign_keys=ON`
- `synchronous=NORMAL`
- `migration_history`: version, name, checksum, applied_at
- Tüm tenant tablolarında organization_id zorunlu veya session üzerinden türetilir.
- Roller sistem rolü (`organization_id IS NULL`) veya organizasyona özel olabilir.

## Kimlik doğrulama akışı

1. Kayıt transaction'ı kullanıcı, organizasyon, üretici profili ve owner üyeliğini oluşturur.
2. Parola `scrypt$N$r$p$salt$hash` biçiminde saklanır.
3. Login generic hata döndürür; IP + e-posta bazlı rate limit uygular.
4. 32 byte token üretilir, SHA-256 özeti `user_sessions` tablosuna yazılır.
5. Cookie yalnızca opaque token taşır; organizasyon veya rol cookie'den okunmaz.
6. Her istekte session, kullanıcı, üyelik, organizasyon ve rol izinleri veritabanından doğrulanır.
7. Askıya alınan kullanıcı/organizasyon veya süresi dolan session erişemez.

## RBAC

Sistem rolleri: Manufacturer Owner, Sales Manager, Production Manager, Quality Manager, Warehouse Manager, Logistics Coordinator, Finance Manager, Document Controller, Employee.

İzinler modül + aksiyon anahtarıdır. Owner tüm izinlere sahiptir. Diğer roller en az yetki ilkesiyle seed edilir. Özel roller için şema hazırdır; yönetim arayüzü sonraki fazda genişletilir.

## API güvenlik sözleşmesi

- Başarılı yanıt: `{ ok: true, data }`
- Hata yanıtı: `{ ok: false, error: { code, message } }`
- Beklenen hatalar 400/401/403/404/409/429; beklenmeyen hatalar genel 500 mesajı döndürür.
- Mutasyonlarda JSON content-type, Origin/Sec-Fetch-Site ve CSRF doğrulaması yapılır.
- Session gerektiren endpointlerde izin kontrolü zorunludur.
- Path veya body içindeki id ile organizasyon değiştirilemez.
- Audit metadata içine parola, token, parola hash'i veya tam hassas payload yazılmaz.

## FAZ 1 endpointleri

- `POST /api/manufacturer/auth/register`
- `POST /api/manufacturer/auth/login`
- `POST /api/manufacturer/auth/logout`
- `GET /api/manufacturer/auth/session`
- `POST /api/manufacturer/auth/invitations/accept`
- `GET/PATCH /api/manufacturer/organization`
- `GET /api/manufacturer/organization/users`
- `PATCH /api/manufacturer/organization/users/:membershipId`
- `GET/POST /api/manufacturer/organization/invitations`
- `DELETE /api/manufacturer/organization/invitations/:invitationId`
- `GET /api/manufacturer/sessions`
- `DELETE /api/manufacturer/sessions/:sessionId`
- `GET /api/manufacturer/audit-logs`
- `GET /api/manufacturer/health`

## Kabul kontrolleri

- Organizasyon A, B'nin profilini/kullanıcılarını/audit kayıtlarını okuyamaz.
- Rol değişikliği ve kullanıcı askıya alma backend izni olmadan yapılamaz.
- Üretim rolü finans iznine, muhasebe rolü üretim yönetim iznine sahip değildir.
- Oturum tokenı veritabanında açık metin bulunmaz.
- Alıcı, satış fiyatı, kâr marjı veya diğer üretici alanı şemada yer almaz.
- Geçersiz/süresi dolmuş session ve davetler reddedilir.
- SQLite bağlantısı yalnızca üretici veritabanı dosyasını açar.
# Demo Hesaplar

Test için hazır demo hesapları. Tümü aynı parolayı kullanır.

**Parola:** `Eximera2026!Demo`
**Giriş adresi:** `/uretici/giris`

## Hesaplar

| Rol | E-posta | Organizasyon | İzin sayısı |
|---|---|---|---|
| Manufacturer Owner (tam yetki / "admin") | `admin@demo.eximera.com` | Demo Tekstil Sanayi A.Ş. | 46 |
| Manufacturer Owner (tam yetki / "üretici") | `uretici@demo.eximera.com` | Demo Makine Üretim Ltd. Şti. | 46 |
| Production Manager (kısıtlı) | `uretim@demo.eximera.com` | Demo Tekstil Sanayi A.Ş. | 21 |
| Quality Manager (kısıtlı) | `kalite@demo.eximera.com` | Demo Makine Üretim Ltd. Şti. | 21 |

## Rol notu

Sistemde ayrı bir "admin" rolü bulunmuyor. En yetkili rol **Manufacturer Owner**
olup 46 iznin tamamına sahiptir; bu yüzden admin hesabı bu rolle oluşturuldu.
Kısıtlı roller (`Production Manager`, `Quality Manager`) RBAC davranışını test
etmek içindir.

## Ne test edilebilir

- **Çoklu kiracı izolasyonu:** `admin` ve `uretici` farklı organizasyonlardadır ve
  birbirinin verisini göremez.
- **RBAC:** `uretim` ve `kalite` hesapları `Kullanıcı Yönetimi` ve
  `Denetim Kayıtları` ekranlarında `403` / yetkisiz sayfasına yönlenir.
- **Davet akışı:** Her iki firmada da kabul edilmiş davetler mevcuttur
  (Kullanıcı Yönetimi ekranında görünür).
- **Audit:** 28 kayıt ile Denetim Kayıtları ekranı doludur.

## Yeni hesap eklemek

```bash
npm run demo:seed                 # varsayılan: http://127.0.0.1:3000
```

Script tekrar çalıştırılabilir; var olan hesapları atlar, eksikleri oluşturur.
Farklı bir adrese karşı çalıştırmak için:

```bash
node scripts/seed-demo.mjs https://ornek-adres
```

## Temiz başlangıç

Demo hesapları dahil tüm veriyi silmek için:

```bash
npm run db:reset     # sonraki istekte şema + roller yeniden kurulur
npm run demo:seed    # demo hesapları yeniden oluştur
```

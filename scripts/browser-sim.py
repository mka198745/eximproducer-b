"""
Tarayıcıyı birebir taklit eden giriş testi.

curl testlerim iki şeyi yapmıyordu:
  1. Set-Cookie başlıklarını bir çerez kavanozuna koymuyordu
  2. 307 yönlendirmelerini takip etmiyordu

Bu betik gerçek bir tarayıcı gibi davranır: çerezleri saklar, yönlendirmeleri
izler ve her adımı yazar. Böylece kullanıcının tarayıcısında olan biteni
sunucu tarafında yeniden üretir.
"""
import http.cookiejar
import json
import urllib.error
import urllib.parse
import urllib.request

BASE = "http://127.0.0.1:3000"
EMAIL = "admin@demo.eximera.com"
PASSWORD = "Eximera2026!Demo"

# Önizleme proxy'sinin gönderdiği başlıklar (tarayıcının Origin'i budur).
ORIGIN = "https://3000-abc.e2b.app"
FORWARDED = {
    "x-forwarded-host": "3000-abc.e2b.app",
    "x-forwarded-proto": "https",
}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None  # yönlendirmeyi takip etme, elle görelim


def make_opener():
    jar = http.cookiejar.CookieJar()
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar)), jar


def request(opener, url, method="GET", body=None, extra=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("origin", ORIGIN)
    req.add_header("referer", ORIGIN + "/uretici/giris")
    for k, v in FORWARDED.items():
        req.add_header(k, v)
    if data:
        req.add_header("content-type", "application/json")
    for k, v in (extra or {}).items():
        req.add_header(k, v)
    try:
        with opener.open(req, timeout=20) as r:
            return r.status, dict(r.headers), r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode("utf-8", "replace")


def show_jar(jar, label):
    print(f"  [{label}] çerezler:")
    found = False
    for c in jar:
        found = True
        flags = []
        if c.secure:
            flags.append("Secure")
        if c.has_nonstandard_attr("HttpOnly"):
            flags.append("HttpOnly")
        if c.has_nonstandard_attr("Partitioned"):
            flags.append("Partitioned")
        ss = c.get_nonstandard_attr("SameSite")
        if ss:
            flags.append(f"SameSite={ss}")
        print(f"      {c.name:<20} domain={c.domain:<22} yol={c.path:<4} {'; '.join(flags)}")
    if not found:
        print("      (boş)")


def main():
    opener, jar = make_opener()

    print("═" * 70)
    print("ADIM 1 — Giriş sayfası")
    print("═" * 70)
    status, headers, _ = request(opener, f"{BASE}/uretici/giris")
    print(f"  GET /uretici/giris → {status}")
    show_jar(jar, "sonra")

    print()
    print("═" * 70)
    print("ADIM 2 — POST /api/manufacturer/auth/login (tarayıcı gibi, Origin ile)")
    print("═" * 70)
    status, headers, body = request(
        opener,
        f"{BASE}/api/manufacturer/auth/login",
        "POST",
        {"email": EMAIL, "password": PASSWORD},
    )
    print(f"  → {status}")
    try:
        payload = json.loads(body)
        print(f"  ok={payload.get('ok')}  hata={payload.get('error')}")
        data = payload.get("data") or {}
        if data.get("token"):
            print(f"  token={data['token'][:16]}…  handoff={data.get('handoffPath')}")
    except Exception:
        print(f"  gövde: {body[:200]}")
    for k, v in headers.items():
        if k.lower() == "set-cookie":
            print(f"  Set-Cookie: {v[:110]}")
    show_jar(jar, "login sonrası")

    print()
    print("═" * 70)
    print("ADIM 3 — Panel isteği (çerez kavanozu ile, tarayıcı gibi)")
    print("═" * 70)
    # Yönlendirmeleri TAKİP ET: tarayıcı da takip eder.
    status, headers, body = request(opener, f"{BASE}/uretici/panel/genel-bakis")
    print(f"  GET /uretici/panel/genel-bakis → {status}")
    loc = headers.get("Location")
    if loc:
        print(f"  Location: {loc}")

    if status == 200:
        checks = {
            "Genel Bakış": "Genel Bakış" in body,
            "Demo Tekstil": "Demo Tekstil" in body,
            "admin@demo.eximera.com": "admin@demo.eximera.com" in body,
            "Oturum doğrulanıyor (takıldı)": "Oturum doğrulanıyor" in body,
            "giris formu (geri döndü)": "Tekrar hoş geldiniz" in body,
        }
        for k, v in checks.items():
            print(f"    {'✓' if v else '✗'} {k}")
    else:
        print("    panel AÇILMADI")

    print()
    print("═" * 70)
    print("ADIM 4 — Sadece token çerezi (iframe çerez engelli senaryo)")
    print("═" * 70)
    opener2, jar2 = make_opener()
    status, headers, body = request(
        opener2, f"{BASE}/api/manufacturer/auth/login", "POST",
        {"email": EMAIL, "password": PASSWORD},
    )
    token = (json.loads(body).get("data") or {}).get("token")
    jar3 = http.cookiejar.CookieJar()
    opener3 = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar3))
    if token:
        import http.cookiejar as cj
        c = cj.Cookie(0, "eximera_mp_token", token, None, False,
                      "3000-abc.e2b.app", False, False, "/", True, False, None,
                      True, None, None, {})
        jar3.set_cookie(c)
        status, headers, body = request(opener3, f"{BASE}/uretici/panel/genel-bakis")
        print(f"  sadece eximera_mp_token ile → {status}")
        print(f"    panel içeriği: {'✓' if 'Demo Tekstil' in body else '✗'}")
    print()


if __name__ == "__main__":
    main()

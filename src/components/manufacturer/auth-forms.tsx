"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button, Input } from "@/components/manufacturer/ui";
import { AuthShell } from "@/components/manufacturer/auth-shell";
import { hasSessionCookie, rememberAuthPayload } from "@/lib/manufacturer/client-auth";

type ApiPayload<T> = {
  ok: boolean;
  data?: T;
  error?: { message?: string };
};

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    // Send/receive cookies even inside a cross-site iframe preview.
    credentials: "include",
  });
  const payload = (await response.json()) as ApiPayload<T>;
  if (!response.ok || !payload.ok || !payload.data) {
    throw new Error(payload.error?.message ?? "İşlem tamamlanamadı.");
  }
  return payload.data;
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-100 bg-red-50 p-3.5 text-sm text-red-700">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function FormSuccess({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50 p-3.5 text-sm text-emerald-700">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function PasswordInput({
  label,
  name,
  autoComplete,
  value,
  onChange,
}: {
  label: string;
  name: string;
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="block" htmlFor={name}>
      <span className="mb-1.5 block text-sm font-medium text-[#172033]">{label}</span>
      <span className="relative block">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 pr-11 text-sm outline-none transition focus:border-[#1F5EFF] focus:ring-4 focus:ring-[#1F5EFF]/10"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
          aria-label={visible ? "Parolayı gizle" : "Parolayı göster"}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </span>
    </label>
  );
}

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await postJson<{
        token: string;
        expiresAt: number;
        csrfToken: string;
        handoffPath?: string;
      }>("/api/manufacturer/auth/login", { email, password });

      // Mirror the session into localStorage: if the browser drops the cookie
      // (iframe/third-party), API calls still authenticate via the header.
      rememberAuthPayload(result);

      /**
       * Navigation must be a FULL page load, never `router.push`.
       *
       * The panel is a Server Component guarded by a cookie read. A client-side
       * transition fetches the RSC payload, and a redirect response (or a route
       * handler returning HTML) makes that payload invalid — which is what made
       * sign-in appear broken. `window.location.assign` guarantees the browser
       * issues a real document request that carries the new cookie.
       *
       * If the marker cookie is missing the browser dropped our cookies
       * (third-party iframe). Following the single-use handoff URL makes the
       * handoff Route Handler write a fresh session before the panel loads.
       */
      const cookieAccepted = hasSessionCookie();
      const target =
        !cookieAccepted && result.handoffPath
          ? result.handoffPath
          : "/uretici/panel/genel-bakis";

      window.location.assign(target);
      return;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Giriş yapılamadı.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Tekrar hoş geldiniz"
      description="Üretici portalınıza güvenli oturum açarak operasyonlarınıza devam edin."
      footer={
        <span>
          Henüz üretici hesabınız yok mu?{" "}
          <Link href="/uretici/kayit" className="font-semibold text-[#1F5EFF] hover:underline">
            Başvuru oluşturun
          </Link>
        </span>
      }
    >
      <FormError message={error} />
      <form onSubmit={submit} className="space-y-5">
        <Input
          label="E-posta adresi"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="ad@firma.com"
        />
        <PasswordInput
          label="Parola"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Güvenli giriş yap
          {!loading ? <ArrowRight className="h-4 w-4" /> : null}
        </Button>
      </form>
      <p className="mt-5 text-center text-xs leading-5 text-slate-400">
        Oturum açarak EXIMERA üretici portalı güvenlik ve kullanım politikalarını kabul etmiş olursunuz.
      </p>
    </AuthShell>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    organizationName: "",
    email: "",
    password: "",
    country: "Türkiye",
    city: "",
    acceptTerms: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update(field: keyof typeof form, value: string | boolean) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await postJson<{ token?: string; expiresAt?: number; csrfToken?: string }>(
        "/api/manufacturer/auth/register",
        form,
      );
      rememberAuthPayload(result);
      router.push("/uretici/panel/genel-bakis");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Başvuru oluşturulamadı.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Üretici başvurusu oluşturun"
      description="Önce firma hesabınızı oluşturun. KYC, yasal belgeler ve üretim doğrulama adımlarını panelinizden tamamlayabilirsiniz."
      footer={
        <span>
          Zaten hesabınız var mı?{" "}
          <Link href="/uretici/giris" className="font-semibold text-[#1F5EFF] hover:underline">
            Giriş yapın
          </Link>
        </span>
      }
    >
      <FormError message={error} />
      <form onSubmit={submit} className="space-y-5">
        <Input
          label="Ad soyad"
          name="fullName"
          autoComplete="name"
          required
          value={form.fullName}
          onChange={(event) => update("fullName", event.target.value)}
          placeholder="Yetkili adınız ve soyadınız"
        />
        <Input
          label="Firma unvanı"
          name="organizationName"
          autoComplete="organization"
          required
          value={form.organizationName}
          onChange={(event) => update("organizationName", event.target.value)}
          placeholder="Örn. Anadolu Üretim San. ve Tic. A.Ş."
        />
        <Input
          label="İş e-postası"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={(event) => update("email", event.target.value)}
          placeholder="ad@firma.com"
        />
        <PasswordInput
          label="Parola"
          name="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(value) => update("password", value)}
        />
        <p className="-mt-3 text-xs leading-5 text-slate-500">
          En az 12 karakter; büyük harf, küçük harf ve rakam içermelidir.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Ülke"
            name="country"
            autoComplete="country-name"
            required
            value={form.country}
            onChange={(event) => update("country", event.target.value)}
          />
          <Input
            label="Şehir"
            name="city"
            autoComplete="address-level2"
            value={form.city}
            onChange={(event) => update("city", event.target.value)}
            placeholder="İstanbul"
          />
        </div>
        <label className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 text-sm leading-6 text-slate-600">
          <input
            type="checkbox"
            checked={form.acceptTerms}
            onChange={(event) => update("acceptTerms", event.target.checked)}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-[#1F5EFF]"
            required
          />
          <span>
            EXIMERA üretici portalı kullanım koşullarını, veri işleme ilkelerini ve kontrollü
            tedarik ağı yükümlülüklerini kabul ediyorum.
          </span>
        </label>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Firma hesabını oluştur
          {!loading ? <ArrowRight className="h-4 w-4" /> : null}
        </Button>
      </form>
    </AuthShell>
  );
}

export function InvitationAcceptForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await postJson<{
        organizationName: string;
        token?: string;
        expiresAt?: number;
        csrfToken?: string;
      }>("/api/manufacturer/auth/invitations/accept", {
        token,
        fullName: fullName || undefined,
        password: password || undefined,
      });
      rememberAuthPayload(result);
      setSuccess(`${result.organizationName} organizasyonuna katılımınız tamamlandı. Yönlendiriliyorsunuz…`);
      setTimeout(() => {
        router.push("/uretici/panel/genel-bakis");
        router.refresh();
      }, 900);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Davet kabul edilemedi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Firma davetinizi kabul edin"
      description="EXIMERA üretici organizasyonuna katılarak size tanımlanan rol ve görevlerle çalışmaya başlayın."
    >
      <FormError message={!token ? "Davet bağlantısında token bulunmuyor." : error} />
      <FormSuccess message={success} />
      <form onSubmit={submit} className="space-y-5">
        <Input
          label="Ad soyad"
          name="fullName"
          autoComplete="name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          placeholder="Yeni kullanıcıysanız zorunludur"
        />
        <PasswordInput
          label="Parola"
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
        />
        <p className="-mt-3 text-xs leading-5 text-slate-500">
          Mevcut bir EXIMERA üretici hesabınız varsa bu alanları boş bırakabilirsiniz.
        </p>
        <Button type="submit" size="lg" className="w-full" disabled={loading || !token}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Daveti kabul et ve katıl
        </Button>
      </form>
    </AuthShell>
  );
}

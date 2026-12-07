"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import { Button, Card, Input, Textarea } from "@/components/manufacturer/ui";
import { authFetch } from "@/lib/manufacturer/client-auth";

type OrganizationProfile = {
  organization: {
    name: string;
    country: string | null;
    city: string | null;
    email: string | null;
    phone: string | null;
    website: string | null;
    taxNumber: string | null;
    tradeRegistryNumber: string | null;
  };
  profile: {
    brandName: string | null;
    address: string | null;
    foundedYear: number | null;
    companyType: string | null;
    mainSector: string | null;
    employeeCount: number | null;
    factoryCount: number | null;
    exportExperience: string | null;
    about: string | null;
  };
};

function value(input: string | number | null | undefined) {
  return input ?? "";
}

export function OrganizationProfileForm({ initialData }: { initialData: OrganizationProfile }) {
  const router = useRouter();
  const { organization, profile } = initialData;
  const [form, setForm] = useState({
    name: organization.name,
    brandName: value(profile.brandName),
    country: value(organization.country),
    city: value(organization.city),
    email: value(organization.email),
    phone: value(organization.phone),
    website: value(organization.website),
    address: value(profile.address),
    taxNumber: value(organization.taxNumber),
    tradeRegistryNumber: value(organization.tradeRegistryNumber),
    foundedYear: value(profile.foundedYear),
    companyType: value(profile.companyType),
    mainSector: value(profile.mainSector),
    employeeCount: value(profile.employeeCount),
    factoryCount: value(profile.factoryCount),
    exportExperience: value(profile.exportExperience),
    about: value(profile.about),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function update(field: keyof typeof form, fieldValue: string) {
    setForm((current) => ({ ...current, [field]: fieldValue }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const { response: sessionResponse } = await authFetch("/api/manufacturer/auth/session");
      const sessionPayload = await sessionResponse.json();
      const csrfToken = sessionPayload.data?.csrfToken;
      if (!csrfToken) throw new Error("Oturum doğrulanamadı. Lütfen tekrar giriş yapın.");

      const { response } = await authFetch("/api/manufacturer/organization", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": csrfToken,
        },
        body: JSON.stringify({
          ...form,
          foundedYear: form.foundedYear === "" ? undefined : Number(form.foundedYear),
          employeeCount: form.employeeCount === "" ? undefined : Number(form.employeeCount),
          factoryCount: form.factoryCount === "" ? undefined : Number(form.factoryCount),
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error?.message ?? "Firma profili güncellenemedi.");
      }
      setSuccess("Firma profiliniz başarıyla güncellendi.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Firma profili güncellenemedi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {error ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : null}
      {success ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {success}
        </div>
      ) : null}

      <Card className="p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="font-bold text-[#0B1F3A]">Ticari kimlik</h2>
          <p className="mt-1 text-sm text-slate-500">
            EXIMERA ve resmi süreçlerde kullanılacak firma unvanı ve iletişim bilgileri.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <Input label="Firma unvanı" name="name" required value={form.name} onChange={(event) => update("name", event.target.value)} />
          <Input label="Ticari marka" name="brandName" value={form.brandName} onChange={(event) => update("brandName", event.target.value)} />
          <Input label="Ülke" name="country" required value={form.country} onChange={(event) => update("country", event.target.value)} />
          <Input label="Şehir" name="city" value={form.city} onChange={(event) => update("city", event.target.value)} />
          <Input label="Kurumsal e-posta" name="email" type="email" value={form.email} onChange={(event) => update("email", event.target.value)} />
          <Input label="Telefon" name="phone" value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+90 ..." />
          <Input label="Web sitesi" name="website" type="url" value={form.website} onChange={(event) => update("website", event.target.value)} placeholder="https://..." />
          <Input label="Kuruluş yılı" name="foundedYear" type="number" min={1800} max={new Date().getFullYear()} value={form.foundedYear} onChange={(event) => update("foundedYear", event.target.value)} />
          <div className="md:col-span-2">
            <Textarea label="Adres" name="address" value={form.address} onChange={(event) => update("address", event.target.value)} />
          </div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="font-bold text-[#0B1F3A]">Yasal ve operasyonel bilgiler</h2>
          <p className="mt-1 text-sm text-slate-500">
            Bu bilgiler firma doğrulama ve yetkinlik değerlendirmesinde kullanılır.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <Input label="Vergi numarası" name="taxNumber" value={form.taxNumber} onChange={(event) => update("taxNumber", event.target.value)} />
          <Input label="Ticaret sicil numarası" name="tradeRegistryNumber" value={form.tradeRegistryNumber} onChange={(event) => update("tradeRegistryNumber", event.target.value)} />
          <Input label="Firma türü" name="companyType" value={form.companyType} onChange={(event) => update("companyType", event.target.value)} placeholder="Anonim / Limited / ..." />
          <Input label="Ana üretim sektörü" name="mainSector" value={form.mainSector} onChange={(event) => update("mainSector", event.target.value)} />
          <Input label="Çalışan sayısı" name="employeeCount" type="number" min={0} value={form.employeeCount} onChange={(event) => update("employeeCount", event.target.value)} />
          <Input label="Üretim tesisi sayısı" name="factoryCount" type="number" min={0} value={form.factoryCount} onChange={(event) => update("factoryCount", event.target.value)} />
          <div className="md:col-span-2">
            <Textarea label="İhracat deneyimi" name="exportExperience" value={form.exportExperience} onChange={(event) => update("exportExperience", event.target.value)} hint="İhracat yapılan ülke ve bölgeleri, deneyimi ve varsa referansları belirtin." />
          </div>
          <div className="md:col-span-2">
            <Textarea label="Firma sunumu" name="about" value={form.about} onChange={(event) => update("about", event.target.value)} hint="Üretim yetkinliklerinizi, ürün gruplarınızı ve kalite yaklaşımınızı özetleyin." />
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Değişiklikleri kaydet
        </Button>
      </div>
    </form>
  );
}
import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Database,
  KeyRound,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { Badge, Card, PageHeader } from "@/components/manufacturer/ui";
import { auditActionLabels, formatDateTime, verificationStatusLabels } from "@/lib/manufacturer/format";
import { requirePagePermission } from "@/lib/manufacturer/session";
import {
  getDashboardData,
  getOrganizationProfile,
} from "@/modules/manufacturer/organization/service";

export const metadata: Metadata = { title: "Genel Bakış | EXIMERA Üretici Portalı" };
export const dynamic = "force-dynamic";

function profileCompleteness(organization: Record<string, unknown>, profile: Record<string, unknown>) {
  const values = [
    organization.name,
    organization.country,
    organization.city,
    organization.email,
    organization.phone,
    organization.taxNumber,
    profile.address,
    profile.companyType,
    profile.mainSector,
    profile.about,
  ];
  return Math.round((values.filter(Boolean).length / values.length) * 100);
}

export default async function ManufacturerDashboardPage() {
  const session = await requirePagePermission("dashboard.read");
  const [{ organization, profile }, dashboard] = await Promise.all([
    Promise.resolve(getOrganizationProfile(session)),
    Promise.resolve(getDashboardData(session)),
  ]);
  const completeness = profileCompleteness(
    organization as unknown as Record<string, unknown>,
    profile as unknown as Record<string, unknown>,
  );

  const stats = [
    {
      label: "Firma Doğrulama",
      value: verificationStatusLabels[organization.verificationStatus] ?? organization.verificationStatus,
      icon: ShieldCheck,
      tone: "blue",
      detail: "EXIMERA onay süreci",
    },
    {
      label: "Aktif Kullanıcı",
      value: String(dashboard.memberCount),
      icon: Users,
      tone: "green",
      detail: "Organizasyon üyeliği",
    },
    {
      label: "Aktif Oturum",
      value: String(dashboard.activeSessionCount),
      icon: KeyRound,
      tone: "navy",
      detail: "Güvenli erişim kaydı",
    },
    {
      label: "Profil Tamamlama",
      value: `%${completeness}`,
      icon: Building2,
      tone: "amber",
      detail: "Temel firma bilgileri",
    },
  ];

  return (
    <>
      <PageHeader
        title={`Merhaba, ${session.fullName.split(" ")[0]}`}
        description="Üretici operasyonlarınızın güvenlik, organizasyon ve süreç hazırlık durumunu buradan izleyin."
        actions={
          <Link
            href="/uretici/panel/firma"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1F5EFF] px-4 text-sm font-semibold text-white hover:bg-[#184fd1]"
          >
            Firma profilini düzenle
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      {organization.verificationStatus === "draft" ? (
        <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-3">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <h2 className="font-semibold text-amber-900">Firma başvurunuz taslak aşamasında</h2>
              <p className="mt-1 text-sm leading-6 text-amber-800">
                Temel firma bilgilerinizi tamamlayın. Yasal belgeler, sertifikalar ve fabrika
                doğrulama adımları FAZ 2 ile aktifleşecektir.
              </p>
            </div>
          </div>
          <Badge tone="amber">Taslak</Badge>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="p-5">
              <div className="flex items-start justify-between">
                <div
                  className={`rounded-xl p-2.5 ${
                    stat.tone === "green"
                      ? "bg-emerald-50 text-[#00A86B]"
                      : stat.tone === "amber"
                        ? "bg-amber-50 text-amber-600"
                        : stat.tone === "navy"
                          ? "bg-slate-100 text-[#0B1F3A]"
                          : "bg-blue-50 text-[#1F5EFF]"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-5 text-sm text-slate-500">{stat.label}</p>
              <p className="mt-1 truncate text-2xl font-bold tracking-tight text-[#0B1F3A]">
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-slate-400">{stat.detail}</p>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-[1.45fr_0.85fr]">
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="font-bold text-[#0B1F3A]">FAZ 1 altyapı durumu</h2>
            <p className="mt-1 text-sm text-slate-500">
              Üretici portalının bağımsız ve güvenli temel servisleri
            </p>
          </div>
          <div className="grid gap-px bg-slate-100 md:grid-cols-2">
            {[
              ["Bağımsız SQLite veritabanı", "eximera-manufacturer.db · WAL"],
              ["Kimlik doğrulama", "Scrypt parola · 12 saatlik oturum"],
              ["RBAC yetkilendirme", "9 sistem rolü · modül izinleri"],
              ["Organizasyon izolasyonu", "Session kaynaklı tenant context"],
              ["Audit ve güvenlik", "Audit log · security event · rate limit"],
              ["Entegrasyon temeli", "Idempotency · integration event"],
            ].map(([title, description]) => (
              <div key={title} className="flex gap-3 bg-white p-5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#00A86B]" />
                <div>
                  <p className="text-sm font-semibold text-[#172033]">{title}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-[#0B1F3A]">Hızlı işlemler</h2>
            <Database className="h-5 w-5 text-slate-300" />
          </div>
          <div className="mt-4 space-y-2">
            {[
              ["/uretici/panel/firma", "Firma profilini tamamla", Building2],
              ["/uretici/panel/kullanicilar", "Ekip kullanıcısı davet et", UserCog],
              ["/uretici/panel/ayarlar", "Oturum güvenliğini incele", KeyRound],
            ].map(([href, label, Icon]) => (
              <Link
                key={String(href)}
                href={String(href)}
                className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 text-sm font-medium text-slate-600 transition hover:border-blue-100 hover:bg-blue-50/50 hover:text-[#1F5EFF]"
              >
                <Icon className="h-4 w-4" />
                <span className="flex-1">{String(label)}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ))}
          </div>
          <div className="mt-5 rounded-xl bg-[#0B1F3A] p-4 text-white">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#79A2FF]">
              Sıradaki faz
            </p>
            <p className="mt-2 text-sm font-semibold">Firma, belge ve fabrika onboarding</p>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Yasal belgeler, sertifika takibi ve 25 kriterli fabrika denetimi.
            </p>
          </div>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-bold text-[#0B1F3A]">Son işlemler</h2>
            <p className="mt-1 text-sm text-slate-500">Organizasyonunuzdaki son audit hareketleri</p>
          </div>
          {session.permissions.includes("audit.read") ? (
            <Link
              href="/uretici/panel/denetim-kayitlari"
              className="text-sm font-semibold text-[#1F5EFF] hover:underline"
            >
              Tümünü gör
            </Link>
          ) : null}
        </div>
        {dashboard.recentAudit.length ? (
          <div className="divide-y divide-slate-100">
            {dashboard.recentAudit.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-5 py-4 sm:px-6">
                <div className="rounded-lg bg-slate-100 p-2 text-slate-500">
                  <Clock3 className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#172033]">
                    {auditActionLabels[entry.action] ?? entry.action}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {entry.userFullName ?? "Sistem"}
                  </p>
                </div>
                <time className="shrink-0 text-xs text-slate-400">
                  {formatDateTime(entry.createdAt)}
                </time>
              </div>
            ))}
          </div>
        ) : (
          <p className="px-6 py-10 text-center text-sm text-slate-500">
            Henüz görüntülenecek işlem kaydı bulunmuyor.
          </p>
        )}
      </Card>
    </>
  );
}
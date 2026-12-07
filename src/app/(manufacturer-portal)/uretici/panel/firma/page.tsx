import type { Metadata } from "next";
import { Building2, CheckCircle2, CircleAlert, ShieldCheck } from "lucide-react";
import { OrganizationProfileForm } from "@/components/manufacturer/organization-profile-form";
import { Badge, Card, PageHeader } from "@/components/manufacturer/ui";
import { formatDateTime, verificationStatusLabels } from "@/lib/manufacturer/format";
import { requirePagePermission } from "@/lib/manufacturer/session";
import { getOrganizationProfile } from "@/modules/manufacturer/organization/service";

export const metadata: Metadata = { title: "Firma Profilim | EXIMERA" };
export const dynamic = "force-dynamic";

export default async function OrganizationProfilePage() {
  const session = await requirePagePermission("organization.read");
  const data = getOrganizationProfile(session);
  const canUpdate = session.permissions.includes("organization.update");

  return (
    <>
      <PageHeader
        title="Firma Profilim"
        description="Üretici kimliğinizi, yasal bilgilerinizi ve operasyonel yetkinliklerinizi yönetin."
        actions={
          <Badge tone={data.organization.verificationStatus === "approved" ? "green" : "amber"}>
            {verificationStatusLabels[data.organization.verificationStatus] ?? "Taslak"}
          </Badge>
        }
      />

      <div className="mb-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="flex items-center gap-4 p-5">
          <div className="rounded-xl bg-blue-50 p-3 text-[#1F5EFF]"><Building2 className="h-5 w-5" /></div>
          <div><p className="text-xs text-slate-400">Organizasyon</p><p className="mt-1 font-semibold text-[#172033]">{data.organization.name}</p></div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <div className="rounded-xl bg-emerald-50 p-3 text-[#00A86B]"><CheckCircle2 className="h-5 w-5" /></div>
          <div><p className="text-xs text-slate-400">Hesap durumu</p><p className="mt-1 font-semibold text-[#172033]">Aktif</p></div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <div className="rounded-xl bg-amber-50 p-3 text-amber-600"><ShieldCheck className="h-5 w-5" /></div>
          <div><p className="text-xs text-slate-400">Son güncelleme</p><p className="mt-1 font-semibold text-[#172033]">{formatDateTime(data.profile.updatedAt)}</p></div>
        </Card>
      </div>

      {!canUpdate ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          Bu profili görüntüleme yetkiniz var ancak güncelleme yetkiniz bulunmuyor.
        </div>
      ) : null}

      <fieldset disabled={!canUpdate} className="contents">
        <OrganizationProfileForm initialData={data} />
      </fieldset>
    </>
  );
}
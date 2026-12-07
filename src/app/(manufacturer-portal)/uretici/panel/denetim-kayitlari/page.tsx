import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { Badge, Card, PageHeader } from "@/components/manufacturer/ui";
import { auditActionLabels, formatDateTime } from "@/lib/manufacturer/format";
import { requirePagePermission } from "@/lib/manufacturer/session";
import { getAuditLogs } from "@/modules/manufacturer/organization/service";

export const metadata: Metadata = { title: "Denetim Kayıtları | EXIMERA" };
export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<{ page?: string }> };

export default async function AuditLogsPage({ searchParams }: PageProps) {
  const session = await requirePagePermission("audit.read");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const data = getAuditLogs(session, page);
  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <>
      <PageHeader
        title="Denetim Kayıtları"
        description="Yalnızca kendi organizasyonunuza ait güvenlik ve iş hareketleri gösterilir."
      />
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#172033]">
            <ShieldCheck className="h-4 w-4 text-[#00A86B]" />
            {data.total} kayıt
          </div>
          <Badge tone="blue">Organizasyon kapsamında</Badge>
        </div>
        {data.rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">İşlem</th>
                  <th className="px-4 py-3 font-semibold">Kullanıcı</th>
                  <th className="px-4 py-3 font-semibold">Varlık</th>
                  <th className="px-5 py-3 font-semibold">Zaman</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rows.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-5 py-4 text-sm font-medium text-[#172033]">{auditActionLabels[entry.action] ?? entry.action}</td>
                    <td className="px-4 py-4">
                      <p className="text-sm text-slate-600">{entry.userFullName ?? "Sistem"}</p>
                      <p className="mt-0.5 text-xs text-slate-400">{entry.userEmail ?? "—"}</p>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-500">
                      {entry.entityType ?? "—"}
                      {entry.entityId ? <span className="mt-0.5 block max-w-[180px] truncate font-mono text-[10px] text-slate-400">{entry.entityId}</span> : null}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500">{formatDateTime(entry.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-6 py-12 text-center text-sm text-slate-500">Henüz denetim kaydı bulunmuyor.</p>
        )}
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
          <p className="text-xs text-slate-500">Sayfa {data.page} / {totalPages}</p>
          <div className="flex gap-2">
            <Link href={`/uretici/panel/denetim-kayitlari?page=${Math.max(1, data.page - 1)}`} aria-disabled={data.page <= 1} className={`rounded-lg border border-slate-200 p-2 ${data.page <= 1 ? "pointer-events-none opacity-40" : "hover:bg-slate-50"}`}>
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <Link href={`/uretici/panel/denetim-kayitlari?page=${Math.min(totalPages, data.page + 1)}`} aria-disabled={data.page >= totalPages} className={`rounded-lg border border-slate-200 p-2 ${data.page >= totalPages ? "pointer-events-none opacity-40" : "hover:bg-slate-50"}`}>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </Card>
    </>
  );
}
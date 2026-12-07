import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileClock, KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import { SessionManager } from "@/components/manufacturer/session-manager";
import { Card, PageHeader } from "@/components/manufacturer/ui";
import { requirePagePermission } from "@/lib/manufacturer/session";
import { listUserSessions } from "@/modules/manufacturer/organization/service";

export const metadata: Metadata = { title: "Ayarlar ve Güvenlik | EXIMERA" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requirePagePermission();
  const sessions = listUserSessions(session);
  const canReadAudit = session.permissions.includes("audit.read");

  return (
    <>
      <PageHeader
        title="Ayarlar ve Güvenlik"
        description="Oturumlarınızı ve üretici hesabınızın güvenlik ayarlarını yönetin."
      />
      <div className="mb-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="p-5">
          <KeyRound className="h-5 w-5 text-[#1F5EFF]" />
          <h2 className="mt-4 text-sm font-semibold text-[#172033]">Oturum süresi</h2>
          <p className="mt-1 text-2xl font-bold text-[#0B1F3A]">12 saat</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">Süresi dolan oturumlar otomatik reddedilir.</p>
        </Card>
        <Card className="p-5">
          <LockKeyhole className="h-5 w-5 text-[#00A86B]" />
          <h2 className="mt-4 text-sm font-semibold text-[#172033]">Parola koruması</h2>
          <p className="mt-1 text-2xl font-bold text-[#0B1F3A]">Scrypt</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">Tuzlanmış hash ve timing-safe doğrulama.</p>
        </Card>
        <Card className="p-5">
          <ShieldCheck className="h-5 w-5 text-[#0B1F3A]" />
          <h2 className="mt-4 text-sm font-semibold text-[#172033]">İstek koruması</h2>
          <p className="mt-1 text-2xl font-bold text-[#0B1F3A]">CSRF + RBAC</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">Origin, CSRF token ve backend izin kontrolü.</p>
        </Card>
      </div>

      <div className="space-y-6">
        <SessionManager sessions={sessions} />
        {canReadAudit ? (
          <Link href="/uretici/panel/denetim-kayitlari" className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-200 hover:shadow-sm">
            <div className="rounded-xl bg-blue-50 p-3 text-[#1F5EFF]"><FileClock className="h-5 w-5" /></div>
            <div className="flex-1">
              <h2 className="font-semibold text-[#0B1F3A]">Denetim kayıtları</h2>
              <p className="mt-1 text-sm text-slate-500">Organizasyonunuzdaki giriş, profil, rol ve davet hareketleri.</p>
            </div>
            <ArrowRight className="h-5 w-5 text-slate-400" />
          </Link>
        ) : null}
      </div>
    </>
  );
}
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { Brand } from "@/components/manufacturer/auth-shell";
import { Button } from "@/components/manufacturer/ui";

export default function UnauthorizedPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#F5F7FA] px-5">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-200/50">
        <div className="mb-8 flex justify-center"><Brand /></div>
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-red-50 text-red-600">
          <LockKeyhole className="h-7 w-7" />
        </div>
        <h1 className="mt-6 text-2xl font-bold text-[#0B1F3A]">Bu alana erişim yetkiniz yok</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          Rolünüz bu modül için gerekli izne sahip değil. Erişim gerektiğini düşünüyorsanız firma
          yöneticinizle iletişime geçin.
        </p>
        <Link href="/uretici/panel/genel-bakis" className="mt-7 inline-flex">
          <Button>Genel bakışa dön</Button>
        </Link>
      </div>
    </main>
  );
}
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

export function Brand({ dark = false, compact = false }: { dark?: boolean; compact?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-3">
      <span className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-xl bg-[#1F5EFF] text-lg font-black text-white shadow-lg shadow-blue-950/10">
        E
        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-tl-lg bg-[#00A86B]" />
      </span>
      {!compact ? (
        <span>
          <span className={`block text-lg font-extrabold tracking-[0.12em] ${dark ? "text-white" : "text-[#0B1F3A]"}`}>
            EXIMERA
          </span>
          <span className={`block text-[10px] font-medium uppercase tracking-[0.18em] ${dark ? "text-slate-400" : "text-slate-500"}`}>
            Supply Chain
          </span>
        </span>
      ) : null}
    </Link>
  );
}

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="grid min-h-screen bg-white md:grid-cols-[minmax(0,0.34fr)_minmax(0,0.66fr)] lg:grid-cols-[minmax(360px,0.85fr)_1.15fr]">
      <aside className="relative hidden overflow-hidden bg-[#0B1F3A] p-8 text-white md:flex md:flex-col md:justify-between md:p-6 lg:p-10 xl:p-14">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-[#1F5EFF]/25 blur-3xl" />
        <div className="absolute -bottom-36 -left-24 h-96 w-96 rounded-full bg-[#00A86B]/15 blur-3xl" />
        <div className="relative">
          <Brand dark />
        </div>
        <div className="relative max-w-lg">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#79A2FF] lg:mb-4 lg:text-sm">
            Manufacturer & Product Supplier Portal
          </p>
          <h2 className="text-2xl font-bold leading-tight tracking-tight lg:text-4xl xl:text-5xl">
            Üretimden teslimata, kontrollü tedarik ağı.
          </h2>
          <p className="mt-4 text-sm leading-6 text-slate-300 lg:mt-5 lg:text-base lg:leading-7">
            Üretici operasyonlarınızı EXIMERA ile tek dijital merkezden yönetin. Teklif, üretim,
            kalite, evrak ve hakediş süreçleriniz güvenli organizasyon alanınızda.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-3 lg:mt-10 lg:grid-cols-2 lg:gap-4">
            {["Organizasyon izolasyonu", "Rol bazlı yetkilendirme", "Uçtan uca izlenebilirlik", "Kural tabanlı zekâ"].map((item) => (
              <div key={item} className="flex items-center gap-2 text-xs text-slate-200 lg:text-sm">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#00C57E]" />
                {item}
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs leading-5 text-slate-400">
          Bu portal yalnızca EXIMERA kontrollü tedarik ağındaki üretici ve ürün tedarikçileri içindir.
        </p>
      </aside>
      <section className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-5 py-10 sm:px-10 md:px-6 lg:px-10">
        <div className="w-full max-w-xl">
          <div className="mb-8 md:hidden">
            <Brand />
          </div>
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_20px_60px_rgba(11,31,58,0.08)] sm:p-9 md:p-7 lg:p-9">
            <h1 className="text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-3xl">{title}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
            <div className="mt-7">{children}</div>
          </div>
          {footer ? <div className="mt-5 text-center text-sm text-slate-500">{footer}</div> : null}
        </div>
      </section>
    </main>
  );
}
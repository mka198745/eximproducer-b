import Link from "next/link";
import { ArrowRight, Boxes, Factory, ShieldCheck, Workflow } from "lucide-react";
import { Brand } from "@/components/manufacturer/auth-shell";

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#F5F7FA]">
      <header className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Brand />
        <div className="flex items-center gap-3">
          <Link href="/uretici/giris" className="hidden rounded-xl px-4 py-2.5 text-sm font-semibold text-[#0B1F3A] hover:bg-white md:block">
            Üretici girişi
          </Link>
          <Link href="/uretici/kayit" className="rounded-xl bg-[#1F5EFF] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#184fd1]">
            Başvuru oluştur
          </Link>
        </div>
      </header>

      <section className="relative mx-auto max-w-7xl px-5 pb-20 pt-14 sm:px-8 sm:pt-24">
        <div className="absolute right-0 top-0 -z-0 h-[500px] w-[500px] rounded-full bg-[#1F5EFF]/10 blur-3xl" />
        <div className="relative grid items-center gap-10 md:grid-cols-[1.05fr_0.95fr] md:gap-8 lg:gap-14">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-3 py-1.5 text-xs font-semibold text-[#1F5EFF] shadow-sm">
              <span className="h-2 w-2 rounded-full bg-[#00A86B]" />
              EXIMERA Kontrollü Tedarik Ağı
            </div>
            <h1 className="mt-7 max-w-3xl text-4xl font-bold leading-[1.12] tracking-tight text-[#0B1F3A] md:text-4xl lg:text-5xl xl:text-6xl">
              Üretici operasyonlarında <span className="text-[#1F5EFF]">tek muhatap,</span> tam izlenebilirlik.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-slate-600 md:text-lg">
              Tekliften üretime, kalite kontrolden hakedişe kadar EXIMERA tedarik operasyonlarınızı
              güvenli ve kapalı devre üretici portalınızdan yönetin.
            </p>
            <div className="mt-8 flex flex-col gap-3 md:flex-row md:flex-wrap">
              <Link href="/uretici/kayit" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#1F5EFF] px-6 font-semibold text-white shadow-lg shadow-blue-200 hover:bg-[#184fd1]">
                Üretici başvurusu oluştur
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/uretici/giris" className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-6 font-semibold text-[#0B1F3A] hover:bg-slate-50">
                Mevcut hesabıma giriş
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm text-slate-500">
              {["Organizasyon izolasyonu", "Rol bazlı erişim", "Uçtan uca audit"].map((item) => (
                <span key={item} className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#00A86B]" />{item}
                </span>
              ))}
            </div>
          </div>

          <div className="relative">
            <div className="rounded-[28px] bg-[#0B1F3A] p-5 shadow-2xl shadow-slate-300 md:p-6 lg:p-7">
              <div className="rounded-2xl bg-white p-5 md:p-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Üretici Operasyonları</p>
                    <p className="mt-1 font-bold text-[#0B1F3A]">Tek dijital merkez</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#00875A]">Güvenli</div>
                </div>
                <div className="mt-5 space-y-3">
                  {[
                    [Factory, "Üretim planlama ve WIP", "Termin, kapasite ve gecikme takibi"],
                    [Boxes, "Ürün ve numune yönetimi", "Teknik şartname ve onay süreci"],
                    [Workflow, "Kalite, paketleme ve evrak", "Kontrollü operasyon iş akışları"],
                    [ShieldCheck, "Fatura ve hakediş", "EXIMERA ticari ilişkisine özel finans"],
                  ].map(([Icon, title, description]) => (
                    <div key={String(title)} className="flex items-center gap-4 rounded-xl border border-slate-100 p-4">
                      <div className="rounded-xl bg-blue-50 p-2.5 text-[#1F5EFF]"><Icon className="h-5 w-5" /></div>
                      <div>
                        <p className="text-sm font-semibold text-[#172033]">{String(title)}</p>
                        <p className="mt-1 text-xs text-slate-500">{String(description)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-7 text-xs text-slate-400 md:flex-row md:items-center md:justify-between md:px-8">
          <p>© {new Date().getFullYear()} EXIMERA SUPPLY CHAIN</p>
          <p>Yalnızca yetkili üretici ve ürün tedarikçileri içindir.</p>
        </div>
      </footer>
    </main>
  );
}

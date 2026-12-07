"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  ChevronRight,
  ClipboardCheck,
  Factory,
  FileBadge2,
  FileStack,
  Gauge,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  PackageCheck,
  PanelsTopLeft,
  Settings,
  ShieldCheck,
  Sparkles,
  Truck,
  UserCog,
  Users,
  WalletCards,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Brand } from "@/components/manufacturer/auth-shell";
import { cn } from "@/components/manufacturer/ui";
import { hasPermission, type PermissionKey } from "@/lib/manufacturer/permissions";
import type { TenantContext } from "@/lib/manufacturer/session";
import { authFetch, clearStoredSession } from "@/lib/manufacturer/client-auth";

type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: PermissionKey;
  phase?: string;
};

type NavigationGroup = {
  label: string;
  items: NavigationItem[];
};

const navigation: NavigationGroup[] = [
  {
    label: "Çalışma Alanı",
    items: [
      {
        label: "Genel Bakış",
        href: "/uretici/panel/genel-bakis",
        icon: LayoutDashboard,
        permission: "dashboard.read",
      },
      {
        label: "Firma Profilim",
        href: "/uretici/panel/firma",
        icon: Building2,
        permission: "organization.read",
      },
      {
        label: "Fabrikalarım",
        href: "/uretici/panel/fabrikalar",
        icon: Factory,
        permission: "factories.read",
        phase: "FAZ 2",
      },
      {
        label: "Belgelerim",
        href: "/uretici/panel/belgeler",
        icon: FileBadge2,
        permission: "documents.read",
        phase: "FAZ 2",
      },
      {
        label: "Fabrika Denetimim",
        href: "/uretici/panel/denetim",
        icon: ClipboardCheck,
        permission: "audits.read",
        phase: "FAZ 2",
      },
    ],
  },
  {
    label: "Ticaret ve Üretim",
    items: [
      {
        label: "Ürün Kataloğum",
        href: "/uretici/panel/urunler",
        icon: PackageCheck,
        permission: "products.read",
        phase: "FAZ 3",
      },
      {
        label: "Üretim Kapasitem",
        href: "/uretici/panel/kapasite",
        icon: Gauge,
        permission: "capacity.read",
        phase: "FAZ 3",
      },
      {
        label: "RFQ Talepleri",
        href: "/uretici/panel/rfq",
        icon: FileStack,
        permission: "rfq.read",
        phase: "FAZ 4",
      },
      {
        label: "Tekliflerim",
        href: "/uretici/panel/teklifler",
        icon: FileBadge2,
        permission: "quotes.read",
        phase: "FAZ 4",
      },
      {
        label: "Siparişlerim",
        href: "/uretici/panel/siparisler",
        icon: PanelsTopLeft,
        permission: "orders.read",
        phase: "FAZ 5",
      },
      {
        label: "Numune Yönetimi",
        href: "/uretici/panel/numuneler",
        icon: ClipboardCheck,
        permission: "samples.read",
        phase: "FAZ 5",
      },
      {
        label: "Üretim Planlama",
        href: "/uretici/panel/uretim",
        icon: Workflow,
        permission: "production.read",
        phase: "FAZ 5",
      },
      {
        label: "Kalite Yönetimi",
        href: "/uretici/panel/kalite",
        icon: ShieldCheck,
        permission: "quality.read",
        phase: "FAZ 6",
      },
      {
        label: "Paketleme",
        href: "/uretici/panel/paketleme",
        icon: PackageCheck,
        permission: "packaging.read",
        phase: "FAZ 6",
      },
      {
        label: "Fabrika Çıkış Hazırlığı",
        href: "/uretici/panel/sevkiyat-hazirlik",
        icon: Truck,
        permission: "loading.read",
        phase: "FAZ 6",
      },
      {
        label: "Evrak Yönetimi",
        href: "/uretici/panel/evraklar",
        icon: FileStack,
        permission: "documents.read",
        phase: "FAZ 6",
      },
    ],
  },
  {
    label: "Yönetim",
    items: [
      {
        label: "Finans ve Hakediş",
        href: "/uretici/panel/finans",
        icon: WalletCards,
        permission: "finance.read",
        phase: "FAZ 7",
      },
      {
        label: "Görevlerim",
        href: "/uretici/panel/gorevler",
        icon: ClipboardCheck,
        permission: "tasks.read",
        phase: "FAZ 7",
      },
      {
        label: "Mesajlar",
        href: "/uretici/panel/mesajlar",
        icon: MessageSquare,
        permission: "messages.read",
        phase: "FAZ 7",
      },
      {
        label: "Bildirimler",
        href: "/uretici/panel/bildirimler",
        icon: Bell,
        permission: "notifications.read",
        phase: "FAZ 7",
      },
      {
        label: "AI Asistanlarım",
        href: "/uretici/panel/ai",
        icon: Sparkles,
        permission: "intelligence.use",
        phase: "FAZ 8",
      },
      {
        label: "Kullanıcı Yönetimi",
        href: "/uretici/panel/kullanicilar",
        icon: Users,
        permission: "users.read",
      },
      {
        label: "Ayarlar",
        href: "/uretici/panel/ayarlar",
        icon: Settings,
      },
    ],
  },
];

function SidebarContent({
  session,
  onNavigate,
}: {
  session: TenantContext;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-[#0B1F3A] text-white">
      <div className="flex h-20 items-center border-b border-white/10 px-5">
        <Brand dark />
      </div>
      <div className="border-b border-white/10 px-5 py-4">
        <p className="truncate text-sm font-semibold">{session.organization.name}</p>
        <p className="mt-1 text-xs text-slate-400">{session.role.name}</p>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {navigation.map((group) => {
          const visibleItems = group.items.filter((item) =>
            hasPermission(session.permissions, item.permission),
          );
          if (!visibleItems.length) return null;

          return (
            <div key={group.label} className="mb-5">
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                {group.label}
              </p>
              <div className="space-y-1">
                {visibleItems.map((item) => {
                  const active =
                    pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;
                  const baseClass = cn(
                    "group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition",
                    active
                      ? "bg-[#1F5EFF] font-semibold text-white shadow-lg shadow-blue-950/20"
                      : "text-slate-300 hover:bg-white/5 hover:text-white",
                    item.phase && "cursor-not-allowed opacity-55 hover:bg-transparent",
                  );

                  if (item.phase) {
                    return (
                      <div key={item.href} className={baseClass} title={`${item.phase} kapsamında aktifleşecek`}>
                        <Icon className="h-[18px] w-[18px] shrink-0" />
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-semibold text-slate-300">
                          {item.phase}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={baseClass}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {active ? <ChevronRight className="h-4 w-4" /> : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl bg-white/5 p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-[#00A86B]" />
            Güvenli bağlantı aktif
          </div>
          <p className="mt-1.5 text-[11px] leading-4 text-slate-400">
            Oturum ve organizasyon izolasyonu doğrulanıyor.
          </p>
        </div>
      </div>
    </div>
  );
}

export function PortalShell({
  session,
  children,
}: {
  session: TenantContext;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const router = useRouter();

  async function logout() {
    setLoggingOut(true);
    try {
      const { response: sessionResponse } = await authFetch("/api/manufacturer/auth/session");
      const sessionPayload = await sessionResponse.json();
      const csrfToken = sessionPayload.data?.csrfToken;
      if (csrfToken) {
        await authFetch("/api/manufacturer/auth/logout", {
          method: "POST",
          headers: { "x-csrf-token": csrfToken },
        });
      }
      // Drop the local mirror and any handoff attempt state, otherwise the
      // next visit silently re-authenticates from the stored token.
      clearStoredSession();
      try {
        window.sessionStorage.removeItem("eximera_mp_handoff_attempt");
      } catch {
        /* ignore */
      }
      router.push("/uretici/giris");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      {/* Tablet (md) and up use the desktop rail; only phones get the drawer. */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[240px] md:block lg:w-[282px]">
        <SidebarContent session={session} />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            className="absolute inset-0 bg-[#071426]/65 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Menüyü kapat"
          />
          <aside className="relative h-full w-[282px] shadow-2xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-5 z-10 rounded-lg p-2 text-slate-300 hover:bg-white/10"
              aria-label="Menüyü kapat"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent session={session} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="md:pl-[240px] lg:pl-[282px]">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              className="rounded-xl border border-slate-200 p-2 text-slate-600 md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Menüyü aç"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-xs text-slate-400">EXIMERA Manufacturer Portal</p>
              <p className="mt-0.5 max-w-[210px] truncate text-sm font-semibold text-[#0B1F3A] sm:max-w-md md:max-w-[190px] lg:max-w-md">
                {session.organization.name}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 sm:flex">
              <ShieldCheck className="h-3.5 w-3.5" />
              Güvenli oturum
            </div>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-[#172033]">{session.fullName}</p>
              <p className="max-w-[190px] truncate text-xs text-slate-400 lg:max-w-[240px]">{session.email}</p>
            </div>
            <button
              onClick={logout}
              disabled={loggingOut}
              className="rounded-xl border border-slate-200 p-2.5 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              title="Güvenli çıkış"
              aria-label="Güvenli çıkış"
            >
              {loggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clearStoredSession } from "@/lib/manufacturer/client-auth";

/**
 * Redirects an already-authenticated visitor straight to the panel.
 *
 * Only a confirmed *cookie* session counts: redirecting on a localStorage token
 * alone would send the user to the panel, which cannot see that session without
 * a cookie and would bounce straight back here.
 */
export function LoginBridge() {
  const router = useRouter();
  const checked = useRef(false);

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;

    let cancelled = false;

    (async () => {
      try {
        const response = await fetch("/api/manufacturer/auth/me", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });
        const payload = await response.json();

        if (!cancelled && payload?.data?.authenticated) {
          router.replace("/uretici/panel/genel-bakis");
          router.refresh();
        }
      } catch {
        /* stay on the form */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return null;
}

/**
 * Warns when the browser refuses to store cookies at all (plain-HTTP preview or
 * third-party blocking). Without this the login appears to succeed and then
 * silently does nothing, which is impossible for a user to diagnose.
 */
export function CookieWarning() {
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const probe = `eximera_mp_probe_${Math.random().toString(36).slice(2)}`;

      let secure = window.location.protocol === "https:";
      try {
        const response = await fetch("/api/manufacturer/auth/claim", { cache: "no-store" });
        const payload = await response.json();
        secure = Boolean(payload?.data?.cookieDiagnostics?.secureCookie);
      } catch {
        /* keep the protocol guess */
      }

      document.cookie = `${probe}=1; path=/; max-age=60${secure ? "; secure; samesite=none" : "; samesite=lax"}`;
      const stored = document.cookie.split(";").some((c) => c.trim().startsWith(`${probe}=`));
      document.cookie = `${probe}=; path=/; max-age=0`;

      if (!cancelled && !stored) {
        clearStoredSession();
        setBlocked(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!blocked) return null;

  return (
    <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm leading-6 text-amber-800">
      <p className="font-semibold">Tarayıcınız oturum çerezini kabul etmiyor.</p>
      <p className="mt-1 text-xs leading-5">
        Bu genellikle önizleme adresi HTTP üzerinden açıldığında olur. Adresi
        <span className="font-mono"> https:// </span>
        ile açmayı deneyin; sorun sürerse çerezleri engelleyen bir uzantıyı kapatın.
      </p>
    </div>
  );
}

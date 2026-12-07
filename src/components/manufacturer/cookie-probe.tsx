"use client";

import { useEffect, useState } from "react";
import { clearStoredSession } from "@/lib/manufacturer/client-auth";

/**
 * Detects whether this browser actually stores our session cookie.
 *
 * Cookie flags cannot be inferred from the server: the standalone server
 * rewrites `x-forwarded-proto`, so the app cannot see the public scheme. This
 * probe asks the server which flags it chose, mirrors them in a test cookie,
 * and reports whether the browser kept it.
 *
 * When the cookie is rejected (plain-HTTP preview, third-party blocking) the
 * caller can switch to the token-only path instead of looping.
 */
export type CookieVerdict = "probing" | "ok" | "blocked" | "unknown";

export function useCookieCapability() {
  const [verdict, setVerdict] = useState<CookieVerdict>("probing");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const name = `eximera_mp_probe_${Math.random().toString(36).slice(2)}`;
      let secure = true;

      try {
        const diagnostics = await fetch("/api/manufacturer/auth/claim", {
          credentials: "include",
          cache: "no-store",
        });
        const payload = await diagnostics.json();
        secure = Boolean(payload?.data?.cookieDiagnostics?.secureCookie);
      } catch {
        secure = window.location.protocol === "https:";
      }

      // Mirror exactly the flags the server would use for the real cookie.
      document.cookie = `${name}=1; path=/; max-age=60${secure ? "; secure" : ""}${
        secure ? "; samesite=none" : "; samesite=lax"
      }`;

      const stored = document.cookie
        .split(";")
        .some((entry) => entry.trim().startsWith(`${name}=`));

      document.cookie = `${name}=; path=/; max-age=0`;
      if (cancelled) return;

      if (stored) {
        setVerdict("ok");
        return;
      }

      /**
       * The browser refused the cookie. Retry without `Secure` only when we are
       * genuinely on plain HTTP; on HTTPS a non-Secure cookie would be worse.
       */
      if (window.location.protocol !== "https:") {
        document.cookie = `${name}=1; path=/; max-age=60; samesite=lax`;
        const laxStored = document.cookie
          .split(";")
          .some((entry) => entry.trim().startsWith(`${name}=`));
        document.cookie = `${name}=; path=/; max-age=0`;
        if (!cancelled) setVerdict(laxStored ? "ok" : "blocked");
        return;
      }

      clearStoredSession();
      setVerdict("blocked");
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return verdict;
}

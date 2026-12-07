"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  clearStoredSession,
  getStoredToken,
  rememberAuthPayload,
} from "@/lib/manufacturer/client-auth";

/**
 * Bridges a header/localStorage token back to the server-rendered panel, which
 * can only read cookies.
 *
 * Flow (runs at most once per mount, bounded by MAX_ATTEMPTS):
 *   1. `?kt=` present  → POST /auth/claim, reload once without the nonce
 *   2. token present   → POST /auth/me {handoff:true}, reload with `?kt=`
 *   3. neither         → bounce to the sign-in screen
 *
 * Every branch terminates. A previous version could sit on the "checking
 * session" screen forever when the cookie was silently rejected, so failures
 * now always end in a redirect or an explicit error message.
 */
const ATTEMPT_KEY = "eximera_mp_handoff_attempt";
const MAX_ATTEMPTS = 2;

function readAttempts() {
  try {
    return Number(window.sessionStorage.getItem(ATTEMPT_KEY) ?? "0");
  } catch {
    return 0;
  }
}

function bumpAttempts() {
  try {
    window.sessionStorage.setItem(ATTEMPT_KEY, String(readAttempts() + 1));
  } catch {
    /* ignore */
  }
}

function resetAttempts() {
  try {
    window.sessionStorage.removeItem(ATTEMPT_KEY);
  } catch {
    /* ignore */
  }
}

export function SessionBridge() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const started = useRef(false);

  useEffect(() => {
    // Only ever run once per mount; re-entering on every render caused the
    // "sürekli sayfa yenileme" loop.
    if (started.current) return;
    started.current = true;

    let cancelled = false;

    const goToLogin = () => {
      if (cancelled) return;
      clearStoredSession();
      resetAttempts();
      router.replace("/uretici/giris");
    };

    async function run() {
      const kt = searchParams.get("kt");
      const token = getStoredToken();

      // Nothing to bridge: this is a plain unauthenticated visit.
      if (!kt && !token) {
        goToLogin();
        return;
      }

      // 1) Trade the single-use nonce for a cookie session.
      if (kt) {
        try {
          const response = await fetch("/api/manufacturer/auth/claim", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ nonce: kt }),
            credentials: "include",
          });
          const payload = await response.json();

          if (payload?.data?.claimed) {
            rememberAuthPayload(payload.data);
            resetAttempts();
            if (!cancelled) {
              const params = new URLSearchParams(searchParams.toString());
              params.delete("kt");
              const query = params.toString();
              router.replace(query ? `${pathname}?${query}` : pathname);
              router.refresh();
            }
            return;
          }
        } catch {
          /* fall through */
        }

        // Nonce invalid or already used: start over with a fresh login.
        goToLogin();
        return;
      }

      // 2) No nonce: ask the server to mint one for the guarded page.
      if (readAttempts() >= MAX_ATTEMPTS) {
        goToLogin();
        return;
      }
      bumpAttempts();

      try {
        const response = await fetch("/api/manufacturer/auth/me", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${token}`,
            "x-auth-token": token as string,
          },
          body: JSON.stringify({ token, handoff: true }),
          credentials: "include",
        });
        const payload = await response.json();

        const nonce = payload?.data?.handoff?.nonce;
        if (payload?.data?.authenticated && nonce) {
          if (!cancelled) router.replace(`${pathname}?kt=${nonce}`);
          return;
        }

        goToLogin();
      } catch {
        goToLogin();
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
    // Keyed on the URL only: state updates must not re-trigger the exchange.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  return null;
}

/** Redundant safety net: never leave the user on the spinner indefinitely. */
export function SessionWatchdog({ timeoutMs = 6000 }: { timeoutMs?: number }) {
  const router = useRouter();
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setExpired(true), timeoutMs);
    return () => window.clearTimeout(timer);
  }, [timeoutMs]);

  useEffect(() => {
    if (!expired) return;
    clearStoredSession();
    router.replace("/uretici/giris");
  }, [expired, router]);

  return (
    <p className="mt-3 max-w-xs text-center text-xs leading-5 text-slate-400">
      Oturum kurulamadı. Giriş ekranına yönlendiriliyorsunuz…
    </p>
  );
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { authFetch, getStoredToken } from "@/lib/manufacturer/client-auth";

/**
 * When the cookie was dropped but a token exists in localStorage, the user is
 * already authenticated for the API — hand the session back to the server so
 * the sign-in form never becomes a dead end.
 */
export function LoginBridge() {
  const router = useRouter();

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;

    let cancelled = false;
    (async () => {
      try {
        const { response } = await authFetch("/api/manufacturer/auth/me", { method: "POST" });
        const payload = await response.json();
        if (!cancelled && payload?.data?.authenticated) {
          router.replace("/uretici/panel/genel-bakis");
          router.refresh();
        }
      } catch {
        /* no stored session → keep showing the form */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return null;
}

import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  consumeHandoffNonce,
  createSession,
  csrfCookieOptions,
  getCurrentSession,
  sessionCookieOptions,
  type TenantContext,
} from "./session";
import { createCsrfToken } from "./security";

/**
 * Server-side guard + handoff claim for the panel.
 *
 * This is the load-bearing piece of the reference architecture: the guarded
 * page itself consumes the single-use `?kt=` nonce and writes a real cookie
 * session. No client-side bridge is involved, so there is nothing to loop,
 * hang or silently fail — the next request simply arrives with a cookie.
 */
export async function resolvePanelSession(
  handoffNonce?: string | null,
): Promise<{ session: TenantContext | null; claimed: boolean }> {
  const existing = await getCurrentSession();
  if (existing) return { session: existing, claimed: false };

  if (!handoffNonce) return { session: null, claimed: false };

  const claimed = consumeHandoffNonce(handoffNonce);
  if (!claimed) return { session: null, claimed: false };

  const created = createSession({
    userId: claimed.userId,
    organizationId: claimed.organizationId,
  });

  // A Server Component cannot set cookies on the response it is rendering,
  // but `cookies()` writes are allowed in Server Actions / Route Handlers.
  // The panel layout therefore redirects to the same URL after writing, and
  // the following request carries the cookie.
  const cookieStore = await cookies();
  cookieStore.set(
    SESSION_COOKIE,
    created.token,
    sessionCookieOptions(new Date(created.expiresAt)),
  );

  const session = await getCurrentSession();
  return { session, claimed: Boolean(session) };
}

/** Mints the nonce used by `?kt=` and returns the full guarded URL. */
export { mintHandoffNonce } from "./session";
export { createCsrfToken };

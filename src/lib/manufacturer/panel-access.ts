import { getCurrentSession, type TenantContext } from "./session";

/**
 * Panel guard.
 *
 * Session resolution is cookie-first and has NO side effects. The `?kt=`
 * handoff is handled entirely by `src/middleware.ts` → the handoff Route
 * Handler, which is the only place allowed to write cookies.
 *
 * Writing cookies from here previously looked convenient but is invalid: Next.js
 * forbids `cookies().set()` inside a Server Component, so any code path that
 * tried it failed at render time. Keeping this function pure removes that
 * failure mode entirely.
 */
export async function resolvePanelSession(headerToken?: string | null): Promise<{
  session: TenantContext | null;
  claimed: boolean;
}> {
  // Cookie first, then the client-held token (iframe cookie blocking).
  const session = await getCurrentSession(headerToken);
  return { session, claimed: false };
}

/** Re-exported for callers that still build handoff URLs server-side. */
export { mintHandoffNonce } from "./session";
export { createCsrfToken } from "./security";

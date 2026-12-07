import { eq } from "drizzle-orm";
import { getManufacturerDb } from "@/lib/manufacturer-db";
import { rateLimitBuckets } from "@/lib/manufacturer-db/schema";
import { hashToken } from "./crypto";
import { ApiError, getRequestMetadata } from "./http";

export function consumeRateLimit(input: {
  scope: string;
  identifier: string;
  limit: number;
  windowMs: number;
}) {
  const db = getManufacturerDb();
  const key = `${input.scope}:${hashToken(input.identifier)}`;
  const now = Date.now();

  db.transaction((tx) => {
    const bucket = tx
      .select()
      .from(rateLimitBuckets)
      .where(eq(rateLimitBuckets.key, key))
      .get();

    if (!bucket) {
      tx.insert(rateLimitBuckets)
        .values({ key, count: 1, resetAt: now + input.windowMs, updatedAt: now })
        .run();
      return;
    }

    if (bucket.resetAt <= now) {
      tx.update(rateLimitBuckets)
        .set({ count: 1, resetAt: now + input.windowMs, updatedAt: now })
        .where(eq(rateLimitBuckets.key, key))
        .run();
      return;
    }

    if (bucket.count >= input.limit) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      throw new ApiError(
        429,
        "RATE_LIMITED",
        `Çok fazla deneme yapıldı. Lütfen ${retryAfter} saniye sonra tekrar deneyin.`,
      );
    }

    tx.update(rateLimitBuckets)
      .set({ count: bucket.count + 1, updatedAt: now })
      .where(eq(rateLimitBuckets.key, key))
      .run();
  });
}

export function enforceRequestRateLimit(
  request: Request,
  scope: string,
  identifier: string,
  limit = 30,
  windowMs = 60_000,
) {
  const { ipAddress } = getRequestMetadata(request);
  consumeRateLimit({
    scope,
    identifier: `${ipAddress ?? "unknown"}:${identifier}`,
    limit,
    windowMs,
  });
}
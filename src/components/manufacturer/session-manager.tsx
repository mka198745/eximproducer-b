"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Loader2, Monitor, XCircle } from "lucide-react";
import { Badge, Button, Card } from "@/components/manufacturer/ui";
import { formatDateTime } from "@/lib/manufacturer/format";
import { authFetch } from "@/lib/manufacturer/client-auth";

type SessionItem = {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  expiresAt: number;
  createdAt: number;
  lastSeenAt: number | null;
  isCurrent: boolean;
};

export function SessionManager({ sessions }: { sessions: SessionItem[] }) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function revoke(sessionId: string) {
    setPending(sessionId);
    setError(null);
    try {
      const { response: sessionResponse } = await authFetch("/api/manufacturer/auth/session");
      const sessionPayload = await sessionResponse.json();
      const csrfToken = sessionPayload.data?.csrfToken;
      if (!csrfToken) throw new Error("Oturum doğrulanamadı.");

      const { response } = await authFetch(`/api/manufacturer/sessions/${sessionId}`, {
        method: "DELETE",
        headers: { "x-csrf-token": csrfToken },
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error?.message ?? "Oturum kapatılamadı.");
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Oturum kapatılamadı.");
    } finally {
      setPending(null);
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
        <h2 className="font-bold text-[#0B1F3A]">Aktif oturumlarım</h2>
        <p className="mt-1 text-sm text-slate-500">
          Hesabınıza erişen cihazları inceleyin ve tanımadığınız oturumları kapatın.
        </p>
      </div>
      {error ? (
        <div className="m-5 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4" />{error}
        </div>
      ) : null}
      <div className="divide-y divide-slate-100">
        {sessions.map((session) => (
          <div key={session.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div className="rounded-xl bg-slate-100 p-3 text-slate-500"><Monitor className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[#172033]">
                  {session.isCurrent ? "Bu cihaz" : "Diğer oturum"}
                </p>
                {session.isCurrent ? <Badge tone="green">Geçerli oturum</Badge> : null}
              </div>
              <p className="mt-1 truncate text-xs text-slate-500" title={session.userAgent ?? undefined}>
                {session.userAgent ?? "Bilinmeyen cihaz"}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                IP: {session.ipAddress ?? "—"} · Başlangıç: {formatDateTime(session.createdAt)}
              </p>
            </div>
            <div className="text-xs text-slate-400">
              Bitiş: {formatDateTime(session.expiresAt)}
            </div>
            {!session.isCurrent ? (
              <Button variant="secondary" size="sm" disabled={pending === session.id} onClick={() => revoke(session.id)}>
                {pending === session.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                Oturumu kapat
              </Button>
            ) : null}
          </div>
        ))}
      </div>
    </Card>
  );
}
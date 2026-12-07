"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Loader2,
  MailPlus,
  ShieldCheck,
  UserPlus,
  XCircle,
} from "lucide-react";
import { Badge, Button, Card, Input, Select } from "@/components/manufacturer/ui";
import { formatDateTime, roleLabels } from "@/lib/manufacturer/format";
import { authFetch } from "@/lib/manufacturer/client-auth";

type Member = {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  userStatus: string;
  membershipStatus: string;
  title: string | null;
  roleId: string;
  roleKey: string;
  roleName: string;
  joinedAt: number | null;
  lastLoginAt: number | null;
};

type Role = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
};

type Invitation = {
  id: string;
  email: string;
  status: string;
  expiresAt: number;
  createdAt: number;
  roleKey: string;
  roleName: string;
  invitedBy: string;
};

async function getCsrfToken() {
  const { response } = await authFetch("/api/manufacturer/auth/session");
  const payload = await response.json();
  const token = payload.data?.csrfToken;
  if (!token) throw new Error("Oturum doğrulanamadı. Lütfen tekrar giriş yapın.");
  return token as string;
}

async function requestJson(url: string, method: string, body?: unknown) {
  const csrfToken = await getCsrfToken();
  const { response } = await authFetch(url, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      "x-csrf-token": csrfToken,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json();
  if (!response.ok || !payload.ok) {
    throw new Error(payload.error?.message ?? "İşlem tamamlanamadı.");
  }
  return payload.data;
}

export function UserManagement({
  members,
  roles,
  invitations,
  currentUserId,
  canManage,
}: {
  members: Member[];
  roles: Role[];
  invitations: Invitation[];
  currentUserId: string;
  canManage: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [roleKey, setRoleKey] = useState(roles.find((role) => role.key !== "manufacturer_owner")?.key ?? "employee");
  const [title, setTitle] = useState("");
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const inviteRoles = roles.filter((role) => role.key !== "manufacturer_owner");

  async function invite(event: FormEvent) {
    event.preventDefault();
    setPending("invite");
    setError(null);
    setSuccess(null);
    setInviteLink(null);
    try {
      const data = await requestJson("/api/manufacturer/organization/invitations", "POST", {
        email,
        roleKey,
        title,
      });
      setInviteLink(`${window.location.origin}${data.acceptPath}`);
      setSuccess("Davet oluşturuldu. Bağlantıyı kullanıcıya güvenli bir kanal üzerinden iletin.");
      setEmail("");
      setTitle("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Davet oluşturulamadı.");
    } finally {
      setPending(null);
    }
  }

  async function updateMember(membershipId: string, body: Record<string, string>) {
    setPending(membershipId);
    setError(null);
    setSuccess(null);
    try {
      await requestJson(`/api/manufacturer/organization/users/${membershipId}`, "PATCH", body);
      setSuccess("Kullanıcı üyeliği güncellendi.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kullanıcı güncellenemedi.");
    } finally {
      setPending(null);
    }
  }

  async function revokeInvitation(invitationId: string) {
    setPending(invitationId);
    setError(null);
    try {
      await requestJson(
        `/api/manufacturer/organization/invitations/${invitationId}`,
        "DELETE",
      );
      setSuccess("Davet iptal edildi.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Davet iptal edilemedi.");
    } finally {
      setPending(null);
    }
  }

  async function copyInviteLink() {
    if (!inviteLink) return;
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
        </div>
      ) : null}
      {success ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{success}
        </div>
      ) : null}

      {canManage ? (
        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-start gap-3">
            <div className="rounded-xl bg-blue-50 p-2.5 text-[#1F5EFF]"><UserPlus className="h-5 w-5" /></div>
            <div>
              <h2 className="font-bold text-[#0B1F3A]">Yeni kullanıcı davet et</h2>
              <p className="mt-1 text-sm text-slate-500">
                Davet 7 gün geçerlidir. Kullanıcı yalnızca seçtiğiniz rolün yetkilerini alır.
              </p>
            </div>
          </div>
          <form onSubmit={invite} className="grid gap-4 md:grid-cols-2 md:items-end lg:grid-cols-[1.2fr_1fr_1fr_auto]">
            <Input label="E-posta adresi" name="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="kullanici@firma.com" />
            <Select label="Rol" name="roleKey" value={roleKey} onChange={(event) => setRoleKey(event.target.value)}>
              {inviteRoles.map((role) => (
                <option key={role.id} value={role.key}>{roleLabels[role.key] ?? role.name}</option>
              ))}
            </Select>
            <Input label="Görev unvanı" name="title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="İsteğe bağlı" />
            <Button type="submit" disabled={pending === "invite"}>
              {pending === "invite" ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailPlus className="h-4 w-4" />}
              Davet oluştur
            </Button>
          </form>
          {inviteLink ? (
            <div className="mt-4 flex flex-col gap-2 rounded-xl border border-blue-100 bg-blue-50 p-3 sm:flex-row sm:items-center">
              <code className="min-w-0 flex-1 truncate text-xs text-blue-800">{inviteLink}</code>
              <Button variant="secondary" size="sm" onClick={copyInviteLink}>
                {copied ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copied ? "Kopyalandı" : "Bağlantıyı kopyala"}
              </Button>
            </div>
          ) : null}
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <h2 className="font-bold text-[#0B1F3A]">Organizasyon kullanıcıları</h2>
          <p className="mt-1 text-sm text-slate-500">{members.length} kayıtlı üyelik</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Kullanıcı</th>
                <th className="px-4 py-3 font-semibold">Rol</th>
                <th className="px-4 py-3 font-semibold">Durum</th>
                <th className="px-4 py-3 font-semibold">Son giriş</th>
                <th className="px-5 py-3 text-right font-semibold">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((member) => {
                const isSelf = member.userId === currentUserId;
                const isPending = pending === member.membershipId;
                return (
                  <tr key={member.membershipId} className="align-middle">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#0B1F3A] text-sm font-bold text-white">
                          {member.fullName.slice(0, 1).toLocaleUpperCase("tr-TR")}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#172033]">{member.fullName} {isSelf ? <span className="font-normal text-slate-400">(Siz)</span> : null}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{member.email}</p>
                          {member.title ? <p className="mt-0.5 text-xs text-slate-400">{member.title}</p> : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      {canManage && !isSelf ? (
                        <select
                          value={member.roleKey}
                          disabled={isPending}
                          onChange={(event) => updateMember(member.membershipId, { roleKey: event.target.value })}
                          className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs outline-none focus:border-[#1F5EFF]"
                        >
                          {roles.map((role) => <option key={role.id} value={role.key}>{roleLabels[role.key] ?? role.name}</option>)}
                        </select>
                      ) : (
                        <span className="text-sm text-slate-600">{roleLabels[member.roleKey] ?? member.roleName}</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <Badge tone={member.membershipStatus === "active" ? "green" : "red"}>
                        {member.membershipStatus === "active" ? "Aktif" : "Askıda"}
                      </Badge>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-500">
                      {member.lastLoginAt ? formatDateTime(member.lastLoginAt) : "Henüz giriş yok"}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {canManage && !isSelf ? (
                        <Button
                          variant={member.membershipStatus === "active" ? "secondary" : "primary"}
                          size="sm"
                          disabled={isPending}
                          onClick={() => updateMember(member.membershipId, { status: member.membershipStatus === "active" ? "suspended" : "active" })}
                        >
                          {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                          {member.membershipStatus === "active" ? "Askıya al" : "Aktifleştir"}
                        </Button>
                      ) : (
                        <ShieldCheck className="ml-auto h-4 w-4 text-slate-300" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <h2 className="font-bold text-[#0B1F3A]">Davetler</h2>
          <p className="mt-1 text-sm text-slate-500">Son 50 organizasyon daveti</p>
        </div>
        {invitations.length ? (
          <div className="divide-y divide-slate-100">
            {invitations.map((invitation) => (
              <div key={invitation.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#172033]">{invitation.email}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {roleLabels[invitation.roleKey] ?? invitation.roleName} · {invitation.invitedBy} tarafından
                  </p>
                </div>
                <div className="text-xs text-slate-400">
                  Son geçerlilik: {formatDateTime(invitation.expiresAt)}
                </div>
                <Badge tone={invitation.status === "pending" ? "amber" : invitation.status === "accepted" ? "green" : "slate"}>
                  {invitation.status === "pending" ? "Bekliyor" : invitation.status === "accepted" ? "Kabul edildi" : invitation.status === "revoked" ? "İptal edildi" : "Süresi doldu"}
                </Badge>
                {canManage && invitation.status === "pending" ? (
                  <Button variant="ghost" size="sm" disabled={pending === invitation.id} onClick={() => revokeInvitation(invitation.id)}>
                    {pending === invitation.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                    İptal et
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <div className="px-6 py-10 text-center">
            <MailPlus className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-600">Henüz davet oluşturulmadı</p>
            <p className="mt-1 text-sm text-slate-400">Ekip arkadaşlarınızı rol bazlı davet edebilirsiniz.</p>
          </div>
        )}
      </Card>
    </div>
  );
}
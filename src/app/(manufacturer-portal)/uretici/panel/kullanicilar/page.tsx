import type { Metadata } from "next";
import { UserManagement } from "@/components/manufacturer/user-management";
import { PageHeader } from "@/components/manufacturer/ui";
import { requirePagePermission } from "@/lib/manufacturer/session";
import {
  listAssignableRoles,
  listOrganizationInvitations,
  listOrganizationMembers,
} from "@/modules/manufacturer/organization/service";

export const metadata: Metadata = { title: "Kullanıcı Yönetimi | EXIMERA" };
export const dynamic = "force-dynamic";

export default async function OrganizationUsersPage() {
  const session = await requirePagePermission("users.read");
  const members = listOrganizationMembers(session);
  const roles = listAssignableRoles(session);
  const invitations = listOrganizationInvitations(session);
  const canManage = session.permissions.includes("users.manage");

  return (
    <>
      <PageHeader
        title="Kullanıcı Yönetimi"
        description="Üretici organizasyonunuzun kullanıcılarını, rollerini ve güvenli davetlerini yönetin."
      />
      <UserManagement
        members={members}
        roles={roles}
        invitations={invitations}
        currentUserId={session.userId}
        canManage={canManage}
      />
    </>
  );
}
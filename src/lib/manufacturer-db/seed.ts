import { eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import {
  ALL_PERMISSIONS,
  PERMISSION_DEFINITIONS,
  SYSTEM_ROLES,
  SYSTEM_ROLE_PERMISSIONS,
} from "@/lib/manufacturer/permissions";
import * as schema from "./schema";

type ManufacturerDatabase = BetterSQLite3Database<typeof schema>;

const permissionId = (key: string) => `perm_${key}`;

export function seedManufacturerDatabase(db: ManufacturerDatabase) {
  const now = Date.now();

  for (const [key, name, module] of PERMISSION_DEFINITIONS) {
    db.insert(schema.permissions)
      .values({
        id: permissionId(key),
        key,
        name,
        module,
        description: `${name} izni`,
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: schema.permissions.key,
        set: { name, module },
      })
      .run();
  }

  for (const role of SYSTEM_ROLES) {
    db.insert(schema.roles)
      .values({
        id: role.id,
        organizationId: null,
        key: role.key,
        name: role.name,
        description: `${role.name} sistem rolü`,
        isSystem: true,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .run();

    const rolePermissionKeys = SYSTEM_ROLE_PERMISSIONS[role.key] ?? [];
    for (const key of rolePermissionKeys) {
      if (!ALL_PERMISSIONS.includes(key)) continue;
      db.insert(schema.rolePermissions)
        .values({
          roleId: role.id,
          permissionId: permissionId(key),
          createdAt: now,
        })
        .onConflictDoNothing()
        .run();
    }
  }

  const ownerRole = db
    .select({ id: schema.roles.id })
    .from(schema.roles)
    .where(eq(schema.roles.id, "role_manufacturer_owner"))
    .get();

  if (!ownerRole) {
    throw new Error("Manufacturer Owner sistem rolü oluşturulamadı.");
  }
}
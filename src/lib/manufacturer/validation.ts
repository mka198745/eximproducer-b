import { z } from "zod";
import { SYSTEM_ROLES } from "./permissions";

const passwordSchema = z
  .string()
  .min(12, "Parola en az 12 karakter olmalıdır.")
  .max(128, "Parola en fazla 128 karakter olabilir.")
  .regex(/[a-zçğıöşü]/, "Parola en az bir küçük harf içermelidir.")
  .regex(/[A-ZÇĞİÖŞÜ]/, "Parola en az bir büyük harf içermelidir.")
  .regex(/[0-9]/, "Parola en az bir rakam içermelidir.");

export const registerSchema = z.object({
  fullName: z.string().trim().min(3, "Ad soyad en az 3 karakter olmalıdır.").max(120),
  email: z.string().trim().toLowerCase().email("Geçerli bir e-posta adresi girin.").max(254),
  password: passwordSchema,
  organizationName: z
    .string()
    .trim()
    .min(2, "Firma unvanı en az 2 karakter olmalıdır.")
    .max(200),
  country: z.string().trim().min(2, "Ülke bilgisi zorunludur.").max(100),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  acceptTerms: z.boolean().refine((value) => value, "Kullanım koşullarını kabul etmelisiniz."),
});

export const checkHandoffSchema = z.object({
  nonce: z.string().trim().min(32, "Geçersiz handoff jetonu.").max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Geçerli bir e-posta adresi girin."),
  password: z.string().min(1, "Parola zorunludur.").max(128),
});

export const organizationUpdateSchema = z.object({
  name: z.string().trim().min(2, "Firma unvanı zorunludur.").max(200),
  brandName: z.string().trim().max(200).optional().or(z.literal("")),
  country: z.string().trim().min(2, "Ülke zorunludur.").max(100),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  address: z.string().trim().max(1000).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Geçerli bir e-posta adresi girin.")
    .max(254)
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  website: z
    .string()
    .trim()
    .url("Web sitesi https:// veya http:// ile başlamalıdır.")
    .max(500)
    .optional()
    .or(z.literal("")),
  taxNumber: z.string().trim().max(80).optional().or(z.literal("")),
  tradeRegistryNumber: z.string().trim().max(80).optional().or(z.literal("")),
  foundedYear: z.coerce.number().int().min(1800).max(new Date().getFullYear()).optional(),
  companyType: z.string().trim().max(120).optional().or(z.literal("")),
  mainSector: z.string().trim().max(160).optional().or(z.literal("")),
  employeeCount: z.coerce.number().int().min(0).max(10_000_000).optional(),
  factoryCount: z.coerce.number().int().min(0).max(10_000).optional(),
  exportExperience: z.string().trim().max(2000).optional().or(z.literal("")),
  about: z.string().trim().max(5000).optional().or(z.literal("")),
});

const assignableRoleKeys = SYSTEM_ROLES.map((role) => role.key).filter(
  (key) => key !== "manufacturer_owner",
) as [
  Exclude<(typeof SYSTEM_ROLES)[number]["key"], "manufacturer_owner">,
  ...Exclude<(typeof SYSTEM_ROLES)[number]["key"], "manufacturer_owner">[],
];

export const invitationSchema = z.object({
  email: z.string().trim().toLowerCase().email("Geçerli bir e-posta adresi girin.").max(254),
  roleKey: z.enum(assignableRoleKeys),
  title: z.string().trim().max(120).optional().or(z.literal("")),
});

export const membershipUpdateSchema = z
  .object({
    roleKey: z.enum(SYSTEM_ROLES.map((role) => role.key) as [string, ...string[]]).optional(),
    status: z.enum(["active", "suspended"]).optional(),
    title: z.string().trim().max(120).optional().or(z.literal("")),
  })
  .refine((value) => Object.keys(value).length > 0, "Güncellenecek bir alan gönderin.");

export const invitationAcceptanceSchema = z.object({
  token: z.string().min(32).max(300),
  fullName: z.string().trim().min(3).max(120).optional(),
  password: passwordSchema.optional(),
});

export function emptyToNull(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
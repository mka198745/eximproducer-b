import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/manufacturer/auth-forms";
import { getCurrentSession } from "@/lib/manufacturer/session";

export const metadata: Metadata = {
  title: "Üretici Girişi | EXIMERA",
  description: "EXIMERA Manufacturer Portal güvenli üretici girişi.",
};

export const dynamic = "force-dynamic";

export default async function ManufacturerLoginPage() {
  // `?kt=` handoffs are handled by middleware → /api/manufacturer/auth/handoff,
  // which writes the cookie and sends the user into the panel.
  if (await getCurrentSession()) redirect("/uretici/panel/genel-bakis");

  return <LoginForm />;
}

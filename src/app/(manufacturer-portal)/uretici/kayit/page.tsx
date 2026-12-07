import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/manufacturer/auth-forms";
import { getCurrentSession } from "@/lib/manufacturer/session";

export const metadata: Metadata = {
  title: "Üretici Başvurusu | EXIMERA",
  description: "EXIMERA kontrollü tedarik ağı üretici başvurusu.",
};

export const dynamic = "force-dynamic";

export default async function ManufacturerRegisterPage() {
  if (await getCurrentSession()) redirect("/uretici/panel/genel-bakis");
  return <RegisterForm />;
}
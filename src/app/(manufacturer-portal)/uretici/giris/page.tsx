import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/manufacturer/auth-forms";
import { CookieWarning, LoginBridge } from "@/components/manufacturer/login-bridge";
import { getCurrentSession } from "@/lib/manufacturer/session";

export const metadata: Metadata = {
  title: "Üretici Girişi | EXIMERA",
  description: "EXIMERA Manufacturer Portal güvenli üretici girişi.",
};

export const dynamic = "force-dynamic";

export default async function ManufacturerLoginPage() {
  if (await getCurrentSession()) redirect("/uretici/panel/genel-bakis");
  return (
    <>
      <LoginBridge />
      <CookieWarning />
      <LoginForm />
    </>
  );
}
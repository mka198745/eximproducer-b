import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { InvitationAcceptForm } from "@/components/manufacturer/auth-forms";

export const metadata: Metadata = {
  title: "Davet Kabulü | EXIMERA",
};

export default function InvitationPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center bg-[#F5F7FA]">
          <Loader2 className="h-7 w-7 animate-spin text-[#1F5EFF]" />
        </div>
      }
    >
      <InvitationAcceptForm />
    </Suspense>
  );
}
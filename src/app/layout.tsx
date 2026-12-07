import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "EXIMERA Manufacturer Portal",
  description: "EXIMERA SUPPLY CHAIN üretici ve ürün tedarikçisi yönetim portalı.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body className="bg-[#F5F7FA] text-[#172033] antialiased">{children}</body>
    </html>
  );
}

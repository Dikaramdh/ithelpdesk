import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IT Helpdesk | Jagat Satwa Nusantara",
  description: "Portal layanan IT Helpdesk terintegrasi untuk karyawan, tim dukungan, dan manajemen Jagat Satwa Nusantara.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className="font-sans antialiased bg-[#F8FAFC] text-slate-900">{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IT Helpdesk | Jagat Satwa Nusantara",
  description: "Fondasi aplikasi IT Helpdesk Jagat Satwa Nusantara",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

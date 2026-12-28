import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Ağaçkabuğu · Atölye Yönetimi", description: "Ağaçkabuğu mobilya atölyesi sipariş, üretim ve stok yönetimi" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="tr"><body>{children}</body></html>; }

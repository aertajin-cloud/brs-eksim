import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Penyusun BRS Ekspor Impor · BPS Provinsi Sulawesi Tengah",
  description: "Unggah DBF, penyusunan naskah & tabel BRS, dasbor dan pivot ekspor impor",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { endSession, requireUser } from "@/lib/auth";
import { NavLink } from "@/lib/navlink";

async function logout() {
  "use server";
  await endSession();
  redirect("/login");
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireUser();
  return (
    <div className="shell">
      <aside className="side">
        <div className="logo">
          <img src="/logo-bps-sulteng.png" alt="BPS Provinsi Sulawesi Tengah" className="sidelogo" />
          Penyusun BRS<br />Ekspor Impor
        </div>
        <NavLink href="/unggah">Unggah DBF</NavLink>
        <NavLink href="/penyusunan">Penyusunan BRS</NavLink>
        <NavLink href="/dasbor">Dashboard Ekspor Impor</NavLink>
        <NavLink href="/pivot">Pivot</NavLink>
        <div className="me">
          <div>{s.nama || s.username}</div>
          <div className="muted" style={{ color: "#f6c9a6" }}>{s.role === "admin" ? "Admin" : "Pengguna"}</div>
          {s.role === "admin" && (
            <div className="adm"><Link href="/pengaturan">Pengaturan BRS</Link> · <Link href="/pengguna">Pengguna</Link></div>
          )}
          <form action={logout}><button type="submit">Keluar</button></form>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

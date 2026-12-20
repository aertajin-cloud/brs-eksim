import { redirect } from "next/navigation";
import { dbStatus } from "@/lib/seed";

export const dynamic = "force-dynamic";

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  let st: { ready: boolean; users: number };
  let dbError = "";
  try {
    st = await dbStatus();
  } catch (err) {
    st = { ready: false, users: 0 };
    dbError = String((err as Error).message);
  }
  if (st.ready && st.users > 0) redirect("/login");
  const { e } = await searchParams;
  return (
    <main className="auth">
      <form action="/api/setup" method="post" className="card auth-card">
        <h1>Penyiapan awal</h1>
        <p className="muted">
          Langkah ini membuat tabel database, memuat master (HS 2022, HS 2017, pelabuhan, negara, golongan barang HS2), daftar 10 utama BRS 2026, dan membuat akun admin pertama.
        </p>
        {dbError && <p className="error">{dbError}</p>}
        {e && <p className="error">{decodeURIComponent(e)}</p>}
        <label>Nama lengkap<input name="nama" required /></label>
        <label>Nama pengguna admin<input name="username" required pattern="[A-Za-z0-9._-]{3,}" /></label>
        <label>Kata sandi (min. 8 karakter)<input name="password" type="password" minLength={8} required /></label>
        <label className="check">
          <input type="checkbox" name="history" defaultChecked /> Impor data historis dari LK Ekspor Impor Sulteng (Januari 2024–Oktober 2026: 6.512 baris ekspor, 41.569 baris impor)
        </label>
        <button type="submit">Siapkan &amp; buat admin</button>
      </form>
    </main>
  );
}

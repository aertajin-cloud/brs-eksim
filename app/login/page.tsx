import { redirect } from "next/navigation";
import { checkLogin, getSession, startSession } from "@/lib/auth";
import { dbStatus } from "@/lib/seed";

export const dynamic = "force-dynamic";

async function login(formData: FormData) {
  "use server";
  const s = await checkLogin(String(formData.get("username") ?? ""), String(formData.get("password") ?? ""));
  if (!s) redirect("/login?e=1");
  await startSession(s);
  redirect("/penyusunan");
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const st = await dbStatus();
  if (!st.ready || st.users === 0) redirect("/setup");
  if (await getSession()) redirect("/penyusunan");
  const sp = await searchParams;
  return (
    <main className="auth login-bg">
      <form action={login} className="card auth-card">
        <img src="/logo-bps-sulteng.png" alt="BPS Provinsi Sulawesi Tengah" style={{ height: 40, display: "block", marginBottom: 14 }} />
        <h1 style={{ fontSize: 19 }}>Penyusun BRS Ekspor Impor</h1>
        <p className="muted" style={{ marginTop: 0 }}>Masuk untuk mengunggah DBF dan menyusun Berita Resmi Statistik.</p>
        {sp.e && <p className="error">Nama pengguna atau kata sandi salah.</p>}
        <label>Nama pengguna<input name="username" autoComplete="username" required /></label>
        <label>Kata sandi<input name="password" type="password" autoComplete="current-password" required /></label>
        <button type="submit">Masuk</button>
      </form>
    </main>
  );
}

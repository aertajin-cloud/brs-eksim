import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { hashPassword, requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function tambah(fd: FormData) {
  "use server";
  await requireAdmin();
  const username = String(fd.get("username") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  if (!/^[A-Za-z0-9._-]{3,}$/.test(username) || password.length < 8) return;
  await db()`insert into brs_eksim.users (username, nama, password_hash, role)
    values (${username}, ${String(fd.get("nama") ?? "")}, ${await hashPassword(password)}, ${fd.get("role") === "admin" ? "admin" : "user"})
    on conflict (username) do nothing`;
  revalidatePath("/pengguna");
}

async function reset(fd: FormData) {
  "use server";
  await requireAdmin();
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return;
  await db()`update brs_eksim.users set password_hash = ${await hashPassword(password)} where id = ${Number(fd.get("id"))}`;
  revalidatePath("/pengguna");
}

async function hapus(fd: FormData) {
  "use server";
  const me = await requireAdmin();
  const id = Number(fd.get("id"));
  if (id === me.uid) return;
  await db()`delete from brs_eksim.users where id = ${id}`;
  revalidatePath("/pengguna");
}

export default async function PenggunaPage() {
  const me = await requireAdmin();
  const users = await db()`select id, username, nama, role, created_at from brs_eksim.users order by id`;
  return (
    <div>
      <h1>Pengguna</h1>
      <div className="grid2">
        <div className="tbl-wrap">
          <table>
            <thead><tr><th className="l">Nama pengguna</th><th className="l">Nama</th><th className="l">Peran</th><th className="l">Atur ulang sandi</th><th></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="l">{u.username}</td><td className="l">{u.nama}</td><td className="l">{u.role}</td>
                  <td className="l">
                    <form action={reset} className="row"><input type="hidden" name="id" value={u.id} /><input name="password" type="password" minLength={8} placeholder="sandi baru" required /><button className="secondary">Simpan</button></form>
                  </td>
                  <td>{u.id !== me.uid && <form action={hapus}><input type="hidden" name="id" value={u.id} /><button className="danger">Hapus</button></form>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form action={tambah} className="card">
          <h2 style={{ marginTop: 0 }}>Tambah pengguna</h2>
          <label>Nama lengkap<input name="nama" /></label>
          <label>Nama pengguna<input name="username" required pattern="[A-Za-z0-9._-]{3,}" /></label>
          <label>Kata sandi (min. 8)<input name="password" type="password" minLength={8} required /></label>
          <label>Peran<select name="role"><option value="user">Pengguna (entri &amp; lihat olahan)</option><option value="admin">Admin (plus kelola pengguna)</option></select></label>
          <button type="submit">Tambah</button>
        </form>
      </div>
    </div>
  );
}

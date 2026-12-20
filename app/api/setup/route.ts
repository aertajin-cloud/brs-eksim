import { NextResponse, type NextRequest } from "next/server";
import { dbStatus, setupDatabase } from "@/lib/seed";
import { db } from "@/lib/db";
import { hashPassword, startSession } from "@/lib/auth";

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const back = (msg: string) => NextResponse.redirect(new URL(`/setup?e=${encodeURIComponent(msg)}`, req.url), 303);
  const st = await dbStatus();
  if (st.ready && st.users > 0) return NextResponse.redirect(new URL("/login", req.url), 303);
  const f = await req.formData();
  const nama = String(f.get("nama") ?? "").trim();
  const username = String(f.get("username") ?? "").trim();
  const password = String(f.get("password") ?? "");
  if (!/^[A-Za-z0-9._-]{3,}$/.test(username)) return back("Nama pengguna minimal 3 karakter (huruf, angka, titik, garis).");
  if (password.length < 8) return back("Kata sandi minimal 8 karakter.");
  try {
    await setupDatabase({ importHistory: f.get("history") != null });
    const [u] = await db()`insert into brs_eksim.users (username, nama, password_hash, role)
      values (${username}, ${nama}, ${await hashPassword(password)}, 'admin') returning id`;
    await startSession({ uid: u.id, username, nama, role: "admin" });
  } catch (err) {
    return back("Gagal menyiapkan database: " + (err as Error).message);
  }
  return NextResponse.redirect(new URL("/penyusunan", req.url), 303);
}

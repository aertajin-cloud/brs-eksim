import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { COOKIE, signSession, verifySession, type Session } from "./session";
import { db } from "./db";

export async function getSession(): Promise<Session | null> {
  const c = await cookies();
  return verifySession(c.get(COOKIE)?.value);
}

export async function requireUser(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

export async function requireAdmin(): Promise<Session> {
  const s = await requireUser();
  if (s.role !== "admin") redirect("/dasbor");
  return s;
}

export async function startSession(s: Session) {
  const c = await cookies();
  c.set(COOKIE, await signSession(s), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function checkLogin(username: string, password: string): Promise<Session | null> {
  const rows = await db()`select id, username, nama, password_hash, role from brs_eksim.users where lower(username) = lower(${username})`;
  const u = rows[0];
  if (!u) return null;
  if (!(await bcrypt.compare(password, u.password_hash))) return null;
  return { uid: u.id, username: u.username, nama: u.nama, role: u.role };
}

export const hashPassword = (p: string) => bcrypt.hash(p, 10);

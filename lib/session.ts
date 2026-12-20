// Bagian sesi yang aman dipakai di middleware (edge runtime).
import { SignJWT, jwtVerify } from "jose";

export const COOKIE = "brs_eksim_sess";
export type Session = { uid: number; username: string; nama: string; role: "admin" | "user" };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET belum diisi (minimal 16 karakter).");
  return new TextEncoder().encode(s);
}

export async function signSession(s: Session) {
  return new SignJWT({ ...s })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return { uid: Number(payload.uid), username: String(payload.username), nama: String(payload.nama ?? ""), role: payload.role === "admin" ? "admin" : "user" };
  } catch {
    return null;
  }
}

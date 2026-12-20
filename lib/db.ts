import postgres from "postgres";

type Sql = ReturnType<typeof postgres>;
declare global {
  // eslint-disable-next-line no-var
  var __sql: Sql | undefined;
}

/** Cari URL Postgres dari berbagai nama variabel (Neon/Vercel bisa memberi prefix). */
function findDatabaseUrl(): string | undefined {
  const env = process.env;
  // Utamakan koneksi langsung (unpooled): parameter search_path hanya berlaku di koneksi langsung.
  const direct = ["DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING", "DATABASE_URL", "POSTGRES_URL", "POSTGRES_PRISMA_URL", "NEON_DATABASE_URL"];
  for (const k of direct) if (env[k]) return env[k];
  const keys = Object.keys(env).sort();
  const pick = (re: RegExp) => keys.find((k) => re.test(k) && /^postgres(ql)?:\/\//.test(env[k] ?? ""));
  const k = pick(/_DATABASE_URL$/) ?? pick(/_POSTGRES_URL$/) ?? pick(/DATABASE_URL|POSTGRES_URL/);
  if (k) return env[k];
  if (env.PGHOST && env.PGUSER && env.PGDATABASE) {
    const pw = env.PGPASSWORD ? ":" + encodeURIComponent(env.PGPASSWORD) : "";
    return `postgres://${encodeURIComponent(env.PGUSER)}${pw}@${env.PGHOST}/${env.PGDATABASE}?sslmode=require`;
  }
  return undefined;
}

/** Semua tabel aplikasi ini disimpan di schema sendiri, jadi aman walau database Neon-nya
 *  dipakai bersama aplikasi lain (misalnya NITS yang juga punya tabel users/entri). */
export const SCHEMA = "brs_eksim";

/** Neon: host "-pooler" (PgBouncer) mengabaikan search_path, jadi pakai endpoint langsungnya. */
function directUrl(url: string): string {
  return url.replace(/(@ep-[^.@/]+)-pooler\./, "$1.");
}

/** Koneksi Postgres tunggal per instance serverless. */
export function db(): Sql {
  if (globalThis.__sql) return globalThis.__sql;
  const url = findDatabaseUrl();
  if (!url) {
    const seen = Object.keys(process.env).filter((k) => /DATABASE|POSTGRES|^PG|NEON/i.test(k));
    throw new Error(
      "Alamat database tidak ditemukan. Hubungkan Neon Postgres ke proyek Vercel (centang environment Production) lalu Redeploy." +
        (seen.length ? ` Variabel terkait yang terbaca: ${seen.join(", ")}.` : " Tidak ada variabel database yang terbaca di environment ini."),
    );
  }
  const local = /@(localhost|127\.0\.0\.1)[:/]|host=\/|sslmode=disable/.test(url);
  globalThis.__sql = postgres(directUrl(url), {
    connection: { search_path: SCHEMA },
    ssl: local ? false : "require",
    prepare: false, // aman untuk connection pooler (Neon pooled / PgBouncer)
    max: 5,
    idle_timeout: 20,
    onnotice: () => {},
  });
  return globalThis.__sql;
}

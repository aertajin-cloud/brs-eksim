import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { db } from "./db";
import { SCHEMA_SQL } from "./schema";

const readSeed = async (f: string) => JSON.parse(await fs.readFile(path.join(process.cwd(), "seed", f), "utf8"));

async function insertChunks(table: string, cols: string[], rows: unknown[][], chunk = 2000) {
  const sql = db();
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk).map((r) => Object.fromEntries(cols.map((c, j) => [c, r[j] ?? null])));
    await sql`insert into ${sql(table)} ${sql(part, ...cols)} on conflict do nothing`;
  }
}

export async function dbStatus(): Promise<{ ready: boolean; users: number }> {
  try {
    const r = await db()`select count(*)::int as n from brs_eksim.users`;
    return { ready: true, users: r[0].n };
  } catch {
    return { ready: false, users: 0 };
  }
}

export async function setupDatabase(opts: { importHistory: boolean }) {
  const sql = db();
  await sql.unsafe(SCHEMA_SQL);

  const [{ n: nHs }] = await sql`select count(*)::int as n from brs_eksim.m_hs`;
  if (nHs === 0) {
    const cols = ["versi", "hs8", "deskripsi", "jenis", "klasifikasi", "jenis2", "jenis3", "kel_impor"];
    await insertChunks("brs_eksim.m_hs", cols, (await readSeed("hs22.json")).map((r: string[]) => ["HS22", ...r]));
    await insertChunks("brs_eksim.m_hs", cols, (await readSeed("hs17.json")).map((r: string[]) => ["HS17", ...r]));
  }
  const [{ n: nPel }] = await sql`select count(*)::int as n from brs_eksim.m_pelabuhan`;
  if (nPel === 0) {
    const pel: (string | null)[][] = await readSeed("pelabuhan.json");
    // [kode_prop, nama_prop, kode_huruf, kode_num, nama, moda, nama_brs]
    await insertChunks("brs_eksim.m_pelabuhan", ["kode_prop", "nama_propinsi", "kode_huruf", "kode_num", "nama", "moda", "nama_brs"], pel.filter((r) => r[3]));
    const prop = new Map<string, string>();
    for (const r of pel) if (r[0] && r[1] && !prop.has(r[0])) prop.set(r[0], r[1]);
    await insertChunks("brs_eksim.m_propinsi", ["kode", "nama"], [...prop.entries()]);
  }
  const [{ n: nNeg }] = await sql`select count(*)::int as n from brs_eksim.m_negara`;
  if (nNeg === 0) {
    await insertChunks("brs_eksim.m_negara", ["kode_num", "kode_huruf", "nama", "keterangan", "benua", "ket_tambahan", "nama_id"], await readSeed("negara.json"));
  }
  const [{ n: nHsi }] = await sql`select count(*)::int as n from brs_eksim.m_hs_indonesia`;
  if (nHsi === 0) await insertChunks("brs_eksim.m_hs_indonesia", ["hs2", "nama"], await readSeed("hs_indonesia.json"));

  // Daftar 10 utama tetap (sesuai LK 2026) dan pelabuhan tabel BRS
  const daftar: Record<string, Record<string, string[]>> = await readSeed("daftar.json");
  for (const [th, lists] of Object.entries(daftar)) {
    for (const [k, v] of Object.entries(lists)) {
      await sql`insert into brs_eksim.settings (key, value) values (${`daftar_${th}_${k}`}, ${JSON.stringify(v)}) on conflict do nothing`;
    }
  }
  const defaults: Record<string, string> = {
    pel_E: JSON.stringify(["Bahodopi", "Kolonodale", "Luwuk", "Morowali", "Mutiara Palu", "Pantoloan"]),
    pel_I: JSON.stringify(["Donggala", "Bahodopi", "Kolonodale", "Luwuk", "Morowali", "Poso", "Pantoloan"]),
    kepala_nama: "Dr. Daryanto, M.M",
    kepala_jabatan: "Kepala BPS Provinsi Sulawesi Tengah",
    kontak_telp: "(0451) 483610",
    kontak_email: "bps7200@bps.go.id",
  };
  for (const [k, v] of Object.entries(defaults)) await sql`insert into brs_eksim.settings (key, value) values (${k}, ${v}) on conflict do nothing`;

  if (opts.importHistory) {
    for (const arus of ["E", "I"] as const) {
      const [{ n }] = await sql`select count(*)::int as n from brs_eksim.entri where arus = ${arus}`;
      if (n > 0) continue;
      const ent: unknown[][] = await readSeed(arus === "E" ? "entri_ekspor.json" : "entri_impor.json");
      const [up] = await sql`insert into brs_eksim.uploads (arus, nama_file, periode, jumlah_baris, total_nilai, sumber)
        values (${arus}, ${"LK Ekspor Impor Sulteng (ATAP OKT 2026) — " + (arus === "E" ? "Ekspor2024-2026" : "Impor 2024-2026")}, '2024–2026', ${ent.length},
        ${ent.reduce((a, r) => a + Number(r[6]), 0)}, 'lk') returning id`;
      await insertChunks(
        "brs_eksim.entri",
        ["arus", "tahun", "bulan", "pelabuhan", "hs8", "negara", "berat", "nilai", "propasal", "provorigin", "upload_id"],
        ent.map((r) => [arus, ...r, up.id]),
        3000,
      );
    }
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import type { BarisRingkas } from "@/lib/dbf";

export const maxDuration = 60;

type Per = { tahun: number; bulan: number };

export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Belum login" }, { status: 401 });
  const body = await req.json();
  const arus = body.arus === "I" ? "I" : body.arus === "E" ? "E" : null;
  if (!arus) return NextResponse.json({ error: "Pilih ekspor atau impor." }, { status: 400 });
  const sql = db();

  if (body.action === "cek") {
    const periods: Per[] = body.periods ?? [];
    const codes = body.codes ?? {};
    const existing = await Promise.all(periods.map((p) => sql`select count(*)::int as n, coalesce(sum(nilai),0)::float8 as v from brs_eksim.entri where arus = ${arus} and tahun = ${p.tahun} and bulan = ${p.bulan}`));
    const [pel, hs, neg] = await Promise.all([
      sql`select kode_num, nama, kode_prop, nama_brs from brs_eksim.m_pelabuhan where kode_num = any(${codes.pelabuhan ?? []})`,
      sql`select distinct hs8 from brs_eksim.m_hs where hs8 = any(${codes.hs8 ?? []})`,
      sql`select kode_num, nama, nama_id from brs_eksim.m_negara where kode_num = any(${codes.negara ?? []})`,
    ]);
    const pk = new Set(pel.map((r) => r.kode_num)), hk = new Set(hs.map((r) => r.hs8)), nk = new Set(neg.map((r) => r.kode_num));
    return NextResponse.json({
      existing: existing.map((r) => ({ n: r[0].n, v: r[0].v })),
      unknown: {
        pelabuhan: (codes.pelabuhan ?? []).filter((c: string) => !pk.has(c)),
        hs8: (codes.hs8 ?? []).filter((c: string) => !hk.has(c)),
        negara: (codes.negara ?? []).filter((c: string) => !nk.has(c)),
      },
      pelabuhan: Object.fromEntries(pel.map((r) => [r.kode_num, r.nama_brs ?? r.nama])),
      negara: Object.fromEntries(neg.map((r) => [r.kode_num, r.nama_id ?? r.nama])),
    });
  }

  if (body.action === "mulai") {
    const periods: Per[] = body.periods ?? [];
    if (!periods.length) return NextResponse.json({ error: "Tidak ada periode." }, { status: 400 });
    const r = await sql.begin(async (tx) => {
      let deleted = 0;
      for (const p of periods) deleted += (await tx`delete from brs_eksim.entri where arus = ${arus} and tahun = ${p.tahun} and bulan = ${p.bulan}`).count;
      const label = periods.map((p) => `${p.tahun}-${String(p.bulan).padStart(2, "0")}`).join(", ");
      const [up] = await tx`insert into brs_eksim.uploads (arus, nama_file, periode, jumlah_baris, total_nilai, user_id)
        values (${arus}, ${String(body.namaFile ?? "DBF")}, ${label}, 0, 0, ${s.uid}) returning id`;
      return { deleted, uploadId: up.id as number };
    });
    return NextResponse.json(r);
  }

  if (body.action === "isi") {
    const rows: BarisRingkas[] = body.rows ?? [];
    const uploadId = Number(body.uploadId);
    if (!uploadId || !rows.length) return NextResponse.json({ error: "Data kosong." }, { status: 400 });
    const data = rows.map((r) => ({
      arus, tahun: Number(r[0]), bulan: Number(r[1]), pelabuhan: String(r[2] ?? ""), hs8: String(r[3] ?? ""), negara: String(r[4] ?? ""),
      berat: Number(r[5]) || 0, nilai: Number(r[6]) || 0, propasal: r[7] ?? null, provorigin: r[8] ?? null, upload_id: uploadId,
    }));
    for (let i = 0; i < data.length; i += 2000) {
      const part = data.slice(i, i + 2000);
      await sql`insert into brs_eksim.entri ${sql(part, "arus", "tahun", "bulan", "pelabuhan", "hs8", "negara", "berat", "nilai", "propasal", "provorigin", "upload_id")}`;
    }
    return NextResponse.json({ ok: true, n: data.length });
  }

  if (body.action === "selesai") {
    const uploadId = Number(body.uploadId);
    const [r] = await sql`update brs_eksim.uploads u set jumlah_baris = x.n, total_nilai = x.v
      from (select count(*)::int as n, coalesce(sum(nilai),0)::float8 as v from brs_eksim.entri where upload_id = ${uploadId}) x
      where u.id = ${uploadId} returning u.jumlah_baris, u.total_nilai`;
    return NextResponse.json({ ok: true, ...r });
  }

  if (body.action === "hapus") {
    if (s.role !== "admin") return NextResponse.json({ error: "Hanya admin." }, { status: 403 });
    const p: Per = body.period;
    const d = await sql`delete from brs_eksim.entri where arus = ${arus} and tahun = ${p.tahun} and bulan = ${p.bulan}`;
    return NextResponse.json({ ok: true, deleted: d.count });
  }

  return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
}

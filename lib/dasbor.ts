import "server-only";
import { db } from "./db";

export type Rinci = { k: string; cur: number; yoy: number; prev: number; cum: number; cumL: number; wcur: number };


/** Rincian satu dimensi (whitelist) untuk dasbor: nilai bulan ini, bulan lalu, tahun lalu, kumulatif. */
export async function rincian(arus: "E" | "I", dim: "hs2" | "negara" | "pelabuhan" | "migas" | "sektor" | "kelimpor" | "benua" | "hs4" | "moda", Y: number, M: number): Promise<Rinci[]> {
  const sql = db();
  const exprs: Record<typeof dim, string> = {
    hs2: "hs2 || ' ' || coalesce(hs_indonesia, '')",
    hs4: "left(hs8, 4) || ' ' || coalesce(hs_indonesia, '')",
    negara: "coalesce(negara_id, negara)",
    pelabuhan: "case when propinsi = '72' then coalesce(pelabuhan_brs, pelabuhan) else coalesce(initcap(pelabuhan_id), pelabuhan) || ' (' || coalesce(prop_id, propinsi) || ')' end",
    migas: "coalesce(initcap(jenis), '(tanpa keterangan)')",
    sektor: "coalesce(initcap(klasifikasi), '(tanpa keterangan)')",
    kelimpor: "coalesce(kel_impor, '(tanpa keterangan)')",
    benua: "coalesce(benua, '(tanpa keterangan)')",
    moda: "coalesce(moda, '(tanpa keterangan)')",
  };
  const k = sql.unsafe(exprs[dim]);
  const PY = M === 1 ? Y - 1 : Y, PM = M === 1 ? 12 : M - 1;
  const rows = await sql`
    select ${k} as k,
      coalesce(sum(nilai) filter (where tahun = ${Y} and bulan = ${M}), 0)::float8 as cur,
      coalesce(sum(nilai) filter (where tahun = ${PY} and bulan = ${PM}), 0)::float8 as prev,
      coalesce(sum(nilai) filter (where tahun = ${Y - 1} and bulan = ${M}), 0)::float8 as yoy,
      coalesce(sum(nilai) filter (where tahun = ${Y} and bulan <= ${M}), 0)::float8 as cum,
      coalesce(sum(nilai) filter (where tahun = ${Y - 1} and bulan <= ${M}), 0)::float8 as "cumL",
      coalesce(sum(berat) filter (where tahun = ${Y} and bulan = ${M}), 0)::float8 as wcur
    from brs_eksim.v_entri where arus = ${arus} and tahun between ${Y - 1} and ${Y}
    group by 1`;
  return (rows as unknown as Rinci[]).filter((r) => r.cur || r.cum || r.yoy || r.cumL);
}

/** Nilai bulanan per tahun (untuk grafik perbandingan antar tahun). */
export async function bulanan(years: number[]) {
  const rows = await db()`select arus, tahun, bulan, sum(nilai)::float8 as v, sum(berat)::float8 as w from brs_eksim.entri where tahun = any(${years}) group by 1, 2, 3`;
  return rows.map((r) => ({ arus: r.arus as "E" | "I", tahun: r.tahun as number, bulan: r.bulan as number, v: r.v as number, w: r.w as number }));
}

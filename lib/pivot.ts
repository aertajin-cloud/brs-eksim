import "server-only";
import { db } from "./db";
import { BLN } from "./format";

/** Dimensi pivot: whitelist ekspresi SQL atas v_entri (aman dari injeksi karena tetap). */
export const DIMS = {
  arus: { label: "Ekspor / impor", code: "case arus when 'E' then 'Ekspor' else 'Impor' end", name: null, order: "k" },
  tahun: { label: "Tahun", code: "tahun::text", name: null, order: "k" },
  triwulan: { label: "Triwulan", code: "'TW ' || ((bulan - 1) / 3 + 1)", name: null, order: "k" },
  bulan: { label: "Bulan", code: "lpad(bulan::text, 2, '0')", name: null, order: "k" },
  periode: { label: "Tahun-bulan", code: "tahun || '-' || lpad(bulan::text, 2, '0')", name: null, order: "k" },
  hs2: { label: "HS2 (golongan barang)", code: "hs2", name: "hs_indonesia", order: "v" },
  hs4: { label: "HS4", code: "left(hs8, 4)", name: null, order: "v" },
  hs8: { label: "HS8", code: "hs8", name: "hs_id", order: "v" },
  migas: { label: "Migas / non-migas", code: "jenis", name: null, order: "v" },
  klasifikasi: { label: "Sektor", code: "klasifikasi", name: null, order: "v" },
  sublapus: { label: "Kelompok komoditas", code: "jenis3", name: null, order: "v" },
  kelimpor: { label: "Golongan penggunaan barang (BEC)", code: "kel_impor", name: null, order: "v" },
  negara: { label: "Negara tujuan / asal", code: "negara", name: "negara_id", order: "v" },
  benua: { label: "Benua / kawasan", code: "benua", name: null, order: "v" },
  pelabuhan: { label: "Pelabuhan (kode)", code: "pelabuhan", name: "pelabuhan_id", order: "v" },
  pelbrs: { label: "Pelabuhan (nama BRS)", code: "case when propinsi = '72' then coalesce(pelabuhan_brs, pelabuhan) else 'Provinsi lain' end", name: null, order: "v" },
  propmuat: { label: "Provinsi pelabuhan", code: "propinsi", name: "prop_id", order: "v" },
  moda: { label: "Moda (laut/udara)", code: "moda", name: null, order: "v" },
  asal: { label: "Kab/kota asal barang (ekspor)", code: "provorigin", name: null, order: "v" },
} as const;
export type DimKey = keyof typeof DIMS;

export const MEASURES = {
  fob: { label: "Nilai (US$)", dec: 0 },
  juta: { label: "Nilai (juta US$)", dec: 2 },
  berat: { label: "Berat bersih (kg)", dec: 0 },
  ton: { label: "Berat (ribu ton)", dec: 2 },
  hargakg: { label: "Nilai per kg (US$/kg)", dec: 2 },
  hs8: { label: "Jumlah HS8", dec: 0 },
  baris: { label: "Jumlah baris data", dec: 0 },
} as const;
export type MeasKey = keyof typeof MEASURES;

export type PivotParams = {
  arus: "E" | "I" | "EI";
  rows: DimKey; cols: DimKey | null; meas: MeasKey[];
  years: number[]; b1: number; b2: number; hs: string; q: string; top: number; sort: "nilai" | "kode";
  /** rincian HS8 di bawah baris HS2/HS4: semua (sub) atau baris tertentu (open) */
  sub: boolean; open: string[];
};

const pick = <T extends string>(v: unknown, keys: readonly T[], d: T): T => (keys.includes(v as T) ? (v as T) : d);

export function parsePivot(sp: Record<string, string | string[] | undefined>, allYears: number[]): PivotParams {
  const one = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[])[0] : (sp[k] as string | undefined));
  const many = (k: string) => ([] as string[]).concat(sp[k] ?? []);
  const dk = Object.keys(DIMS) as DimKey[];
  const mk = Object.keys(MEASURES) as MeasKey[];
  const rows = pick(one("r"), dk, "hs2");
  const c = one("c");
  const cols = c && c !== "none" ? pick(c, dk, "tahun") : c === "none" ? null : "tahun";
  let meas = many("m").filter((m): m is MeasKey => mk.includes(m as MeasKey));
  if (!meas.length) meas = ["fob"];
  let years = many("th").map(Number).filter((y) => allYears.includes(y));
  if (!years.length) years = allYears.slice(-3);
  const b1 = Math.min(12, Math.max(1, Number(one("b1")) || 1));
  const b2 = Math.min(12, Math.max(b1, Number(one("b2")) || 12));
  const top = [10, 25, 50, 100, 500].includes(Number(one("top"))) ? Number(one("top")) : 50;
  const a = one("a");
  return { arus: a === "I" ? "I" : a === "EI" ? "EI" : "E", rows, cols: cols === rows ? null : cols, meas, years: years.sort(), b1, b2, hs: (one("hs") ?? "").trim(), q: (one("q") ?? "").trim(), top, sort: one("s") === "kode" ? "kode" : "nilai", sub: one("sub") === "1", open: many("buka").filter((x) => /^\d{2,4}$/.test(x)) };
}

type Agg = { fob: number; berat: number; hs8: number; baris: number };
export type Pivot = {
  params: PivotParams;
  colKeys: { k: string; label: string }[];
  rows: { k: string; label: string; cells: Map<string, Agg>; total: Agg; children?: { k: string; label: string; cells: Map<string, Agg>; total: Agg }[] }[];
  drill: boolean;
  colTotals: Map<string, Agg>;
  grand: Agg;
  rowCount: number;
  colsTruncated: number;
};

export function measValue(a: Agg | undefined, m: MeasKey): number | null {
  if (!a) return null;
  if (m === "hargakg") return a.berat ? a.fob / a.berat : null;
  if (m === "juta") return a.fob / 1e6;
  if (m === "ton") return a.berat / 1e6;
  return a[m];
}

function labelOf(dim: DimKey, k: string, nm: string | null) {
  if (dim === "bulan") return BLN[Number(k) - 1] ?? k;
  return nm ? `${k} ${nm}` : k;
}

export async function runPivot(p: PivotParams): Promise<Pivot> {
  const sql = db();
  const R = DIMS[p.rows];
  const C = p.cols ? DIMS[p.cols] : null;
  // Filter HS: kode, awalan, rentang, kecualikan (!)
  const toks = p.hs.split(/[,;\s]+/).map((t) => t.replace(/\./g, "")).filter(Boolean);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type Frag = any;
  const inc: Frag[] = [], exc: Frag[] = [];
  for (const raw of toks) {
    const neg = raw.startsWith("!");
    const t = raw.replace(/^!/, "");
    const r = t.match(/^(\d+)-(\d+)$/);
    let f: Frag;
    if (r && r[1].length === r[2].length) f = sql`left(hs8, ${r[1].length}) between ${r[1]} and ${r[2]}`;
    else if (/^\d+$/.test(t)) f = sql`hs8 like ${t + "%"}`;
    else continue;
    (neg ? exc : inc).push(f);
  }
  const or = (xs: Frag[]): Frag => xs.reduce((acc: Frag, x: Frag, i: number) => (i ? sql`${acc} or ${x}` : x));
  const hsF = sql`${inc.length ? sql`and (${or(inc)})` : sql``} ${exc.length ? sql`and not (${or(exc)})` : sql``}`;
  const ql = "%" + p.q.toLowerCase() + "%";
  const arusList = p.arus === "EI" ? ["E", "I"] : [p.arus];
  const qF = p.q ? sql`and (lower(coalesce(hs_id,'')) like ${ql} or lower(coalesce(negara_id,'')) like ${ql} or lower(coalesce(pelabuhan_id,'')) like ${ql} or lower(coalesce(hs_indonesia,'')) like ${ql} or lower(coalesce(jenis3,'')) like ${ql} or lower(coalesce(negara_en,'')) like ${ql})` : sql``;
  const rk = sql.unsafe(`coalesce((${R.code})::text, '(kosong)')`);
  const rn = R.name ? sql.unsafe(`max(${R.name})`) : sql.unsafe("null");
  const ck = C ? sql.unsafe(`coalesce((${C.code})::text, '(kosong)')`) : sql.unsafe("'Total'");
  const cn = C?.name ? sql.unsafe(`max(${C.name})`) : sql.unsafe("null");
  const data = await sql`
    select ${rk} as rk, ${rn} as rn, ${ck} as ck, ${cn} as cn,
      sum(nilai)::float8 as fob, sum(berat)::float8 as berat,
      
      count(distinct hs8)::int as hs8, count(*)::int as baris
    from brs_eksim.v_entri v
    where v.arus = any(${arusList}) and v.tahun = any(${p.years}) and v.bulan between ${p.b1} and ${p.b2} ${hsF} ${qF}
    group by 1, 3`;
  // total per baris/kolom/keseluruhan dihitung ulang di SQL agar "jumlah HS8" (distinct) tetap benar
  const [rowTot, colTot, grandRows] = await Promise.all([
    sql`select ${rk} as k, sum(nilai)::float8 as fob, sum(berat)::float8 as berat,  count(distinct hs8)::int as hs8, count(*)::int as baris
        from brs_eksim.v_entri v where v.arus = any(${arusList}) and v.tahun = any(${p.years}) and v.bulan between ${p.b1} and ${p.b2} ${hsF} ${qF} group by 1`,
    sql`select ${ck} as k, sum(nilai)::float8 as fob, sum(berat)::float8 as berat,  count(distinct hs8)::int as hs8, count(*)::int as baris
        from brs_eksim.v_entri v where v.arus = any(${arusList}) and v.tahun = any(${p.years}) and v.bulan between ${p.b1} and ${p.b2} ${hsF} ${qF} group by 1`,
    sql`select coalesce(sum(nilai),0)::float8 as fob, coalesce(sum(berat),0)::float8 as berat, count(distinct hs8)::int as hs8, count(*)::int as baris
        from brs_eksim.v_entri v where v.arus = any(${arusList}) and v.tahun = any(${p.years}) and v.bulan between ${p.b1} and ${p.b2} ${hsF} ${qF}`,
  ]);
  const agg = (r: Record<string, unknown>): Agg => ({ fob: Number(r.fob), berat: Number(r.berat), hs8: Number(r.hs8), baris: Number(r.baris) });
  const m0 = p.meas[0];
  // kolom: urut kode untuk waktu, selain itu urut nilai; maksimal 40 kolom
  const cLabels = new Map<string, string>();
  for (const d of data) if (!cLabels.has(d.ck)) cLabels.set(d.ck, C ? labelOf(p.cols!, d.ck, d.cn) : "Total");
  const colTotals = new Map(colTot.map((r) => [r.k as string, agg(r)]));
  let colKeys = [...cLabels.keys()];
  if (C?.order === "k") colKeys.sort();
  else colKeys.sort((a, b) => (measValue(colTotals.get(b), m0) ?? 0) - (measValue(colTotals.get(a), m0) ?? 0));
  const MAXC = 40;
  const colsTruncated = Math.max(0, colKeys.length - MAXC);
  colKeys = colKeys.slice(0, MAXC);
  const byRow = new Map<string, Pivot["rows"][number]>();
  const rowTotals = new Map(rowTot.map((r) => [r.k as string, agg(r)]));
  for (const d of data) {
    let row = byRow.get(d.rk);
    if (!row) { row = { k: d.rk, label: labelOf(p.rows, d.rk, d.rn), cells: new Map(), total: rowTotals.get(d.rk)! }; byRow.set(d.rk, row); }
    row.cells.set(d.ck, agg(d));
  }
  let rows = [...byRow.values()];
  if (p.sort === "kode" || R.order === "k") rows.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
  else rows.sort((a, b) => (measValue(b.total, m0) ?? 0) - (measValue(a.total, m0) ?? 0));
  const rowCount = rows.length;
  rows = rows.slice(0, p.top);
  // Rincian HS8 untuk baris HS2/HS4 yang dibuka
  const drill = p.rows === "hs2" || p.rows === "hs4";
  const openSet = new Set(p.sub ? rows.map((r) => r.k) : p.open);
  const parents = drill ? rows.filter((r) => openSet.has(r.k)).map((r) => r.k) : [];
  if (parents.length) {
    const len = p.rows === "hs2" ? 2 : 4;
    const ch = await sql`
      select hs8 as k, max(hs_id) as nm, ${ck} as ck,
        sum(nilai)::float8 as fob, sum(berat)::float8 as berat,  count(distinct hs8)::int as hs8, count(*)::int as baris
      from brs_eksim.v_entri v
      where v.arus = any(${arusList}) and v.tahun = any(${p.years}) and v.bulan between ${p.b1} and ${p.b2} ${hsF} ${qF} and left(hs8, ${len}) = any(${parents})
      group by 1, 3`;
    const chTot = await sql`
      select hs8 as k, sum(nilai)::float8 as fob, sum(berat)::float8 as berat,  count(distinct hs8)::int as hs8, count(*)::int as baris
      from brs_eksim.v_entri v
      where v.arus = any(${arusList}) and v.tahun = any(${p.years}) and v.bulan between ${p.b1} and ${p.b2} ${hsF} ${qF} and left(hs8, ${len}) = any(${parents})
      group by 1`;
    const tot = new Map(chTot.map((r) => [r.k as string, agg(r)]));
    const kids = new Map<string, { k: string; label: string; cells: Map<string, Agg>; total: Agg }>();
    for (const d of ch) {
      let c = kids.get(d.k);
      if (!c) { c = { k: d.k, label: d.nm ? `${d.k} ${d.nm}` : d.k, cells: new Map(), total: tot.get(d.k)! }; kids.set(d.k, c); }
      c.cells.set(d.ck, agg(d));
    }
    for (const r of rows) {
      if (!openSet.has(r.k)) continue;
      r.children = [...kids.values()].filter((c) => c.k.startsWith(r.k)).sort((a, b) => (measValue(b.total, m0) ?? 0) - (measValue(a.total, m0) ?? 0));
    }
  }
  return { drill, params: p, colKeys: colKeys.map((k) => ({ k, label: cLabels.get(k)! })), rows, colTotals, grand: agg(grandRows[0]), rowCount, colsTruncated };
}

export function pivotQuery(p: PivotParams, over: Record<string, string> = {}) {
  const q = new URLSearchParams();
  q.set("a", p.arus);
  q.set("r", p.rows); q.set("c", p.cols ?? "none");
  p.meas.forEach((m) => q.append("m", m)); p.years.forEach((y) => q.append("th", String(y)));
  q.set("b1", String(p.b1)); q.set("b2", String(p.b2));
  if (p.hs) q.set("hs", p.hs); if (p.q) q.set("q", p.q);
  q.set("top", String(p.top)); q.set("s", p.sort);
  if (p.sub) q.set("sub", "1"); p.open.forEach((k) => q.append("buka", k));
  for (const [k, v] of Object.entries(over)) q.set(k, v);
  return q.toString();
}

export async function getYears(): Promise<number[]> {
  const rows = await db()`select distinct tahun from brs_eksim.entri order by tahun`;
  return rows.map((r) => r.tahun as number);
}

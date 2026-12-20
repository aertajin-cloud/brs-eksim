import "server-only";
import { db } from "./db";
import { BLN_BRS, BULAN } from "./format";

export type Arus = "E" | "I";
/** Lima nilai dasar setiap baris. Nilai dalam juta US$ dan volume dalam ribu ton, sudah dibulatkan 2 desimal
 *  pada tingkat kode terkecil (HS2 / kode negara / kode pelabuhan) seperti di LK, lalu baru dijumlahkan. */
export type V5 = { yoy: number; prev: number; cur: number; cumL: number; cum: number };
export type Baris = { kode: string; label: string; v: V5; w?: V5; jenis?: "item" | "sub" | "total" };

export type TabelKomoditas = {
  arus: Arus; kind: "hs2" | "negara"; mode: "tetap" | "otomatis";
  items: Baris[]; total10: Baris; lainnya: Baris; total: Baris;
  all: Baris[]; // semua kode (untuk naskah: peringkat bulanan & kumulatif)
};
export type TabelPelabuhan = { arus: Arus; rows: Baris[]; all: Baris[]; sulteng: Baris; lain: Baris; total: Baris };

export type Periode = {
  tahun: number; bulan: number; prevTahun: number; prevBulan: number;
  bulanNama: string; prevNama: string;
  /** label kolom */
  lYoy: string; lPrev: string; lCur: string; lCumL: string; lCum: string; lMtm: string; lYoyChg: string; lCtc: string; lPeranan: string;
  rentang: string; // "Januari—Agustus 2026"
};

export type BrsData = {
  p: Periode;
  ada: { E: boolean; I: boolean };
  total: { E: Baris; I: Baris };
  hs2: { E: TabelKomoditas; I: TabelKomoditas };
  negara: { E: TabelKomoditas; I: TabelKomoditas };
  pelabuhan: { E: TabelPelabuhan; I: TabelPelabuhan };
  seri: { label: string; tahun: number; bulan: number; E: number; I: number; NP: number }[];
  catatan: string[];
};

const ZERO = (): V5 => ({ yoy: 0, prev: 0, cur: 0, cumL: 0, cum: 0 });
const add = (a: V5, b: V5): V5 => fix({ yoy: a.yoy + b.yoy, prev: a.prev + b.prev, cur: a.cur + b.cur, cumL: a.cumL + b.cumL, cum: a.cum + b.cum });
const sub = (a: V5, b: V5): V5 => fix({ yoy: a.yoy - b.yoy, prev: a.prev - b.prev, cur: a.cur - b.cur, cumL: a.cumL - b.cumL, cum: a.cum - b.cum });

export function periode(tahun: number, bulan: number): Periode {
  const prevTahun = bulan === 1 ? tahun - 1 : tahun;
  const prevBulan = bulan === 1 ? 12 : bulan - 1;
  const B = BULAN[bulan - 1], PB = BULAN[prevBulan - 1];
  const kum = (y: number) => (bulan === 1 ? `Januari ${y}` : `Januari—${B} ${y}`);
  return {
    tahun, bulan, prevTahun, prevBulan, bulanNama: B, prevNama: PB,
    lYoy: `${B} ${tahun - 1}`, lPrev: `${PB} ${prevTahun}`, lCur: `${B} ${tahun}`,
    lCumL: kum(tahun - 1), lCum: kum(tahun),
    lMtm: prevTahun === tahun ? `${PB}—${B} ${tahun}` : `${PB} ${prevTahun}—${B} ${tahun}`,
    lYoyChg: `${B} ${tahun - 1} - ${B} ${tahun}`,
    lCtc: bulan === 1 ? `Januari ${tahun - 1}-${tahun}` : `Januari—${B} ${tahun - 1}-${tahun}`,
    lPeranan: kum(tahun),
    rentang: kum(tahun),
  };
}

async function getSetting(key: string): Promise<string | null> {
  const r = await db()`select value from brs_eksim.settings where key = ${key}`;
  return r[0]?.value ?? null;
}
export async function getDaftar(tahun: number, key: string): Promise<string[] | null> {
  const v = await getSetting(`daftar_${tahun}_${key}`);
  try { const a = v ? JSON.parse(v) : null; return Array.isArray(a) && a.length ? a.map(String) : null; } catch { return null; }
}
export async function getPelList(arus: Arus): Promise<string[]> {
  const v = await getSetting(`pel_${arus}`);
  try { return v ? JSON.parse(v) : []; } catch { return []; }
}

/** Periode data terakhir yang tersedia untuk ekspor dan impor. */
export async function periodeTersedia() {
  const rows = await db()`select arus, tahun, bulan, count(*)::int as n, sum(nilai)::float8 as nilai from brs_eksim.entri group by 1, 2, 3 order by 2 desc, 3 desc`;
  return rows.map((r) => ({ arus: r.arus as Arus, tahun: r.tahun as number, bulan: r.bulan as number, n: r.n as number, nilai: r.nilai as number }));
}

type AggRow = { arus: Arus; k: string | null; nm: string | null } & Record<"yoy" | "prev" | "cur" | "cumL" | "cum" | "wyoy" | "wprev" | "wcur" | "wcumL" | "wcum", number>;

async function agg(dim: "total" | "hs2" | "negara" | "pelabuhan" | "sulteng", p: Periode): Promise<AggRow[]> {
  const sql = db();
  const Y = p.tahun, M = p.bulan, L = Y - 1;
  const key = {
    total: sql`'T'`,
    sulteng: sql`case when propinsi = '72' then 'S' else 'L' end`,
    hs2: sql`hs2`,
    negara: sql`negara`,
    pelabuhan: sql`case when propinsi = '72' then coalesce(pelabuhan_brs, pelabuhan) else '__LAIN' end`,
  }[dim];
  const nm = {
    total: sql`null`,
    sulteng: sql`null`,
    hs2: sql`max(hs_indonesia)`,
    negara: sql`max(negara_id)`,
    pelabuhan: sql`null`,
  }[dim];
  const rows = await sql`
    select arus, ${key} as k, ${nm} as nm,
      coalesce(sum(nilai) filter (where tahun = ${L} and bulan = ${M}), 0)::float8 as yoy,
      coalesce(sum(nilai) filter (where tahun = ${p.prevTahun} and bulan = ${p.prevBulan}), 0)::float8 as prev,
      coalesce(sum(nilai) filter (where tahun = ${Y} and bulan = ${M}), 0)::float8 as cur,
      coalesce(sum(nilai) filter (where tahun = ${L} and bulan <= ${M}), 0)::float8 as "cumL",
      coalesce(sum(nilai) filter (where tahun = ${Y} and bulan <= ${M}), 0)::float8 as cum,
      coalesce(sum(berat) filter (where tahun = ${L} and bulan = ${M}), 0)::float8 as wyoy,
      coalesce(sum(berat) filter (where tahun = ${p.prevTahun} and bulan = ${p.prevBulan}), 0)::float8 as wprev,
      coalesce(sum(berat) filter (where tahun = ${Y} and bulan = ${M}), 0)::float8 as wcur,
      coalesce(sum(berat) filter (where tahun = ${L} and bulan <= ${M}), 0)::float8 as "wcumL",
      coalesce(sum(berat) filter (where tahun = ${Y} and bulan <= ${M}), 0)::float8 as wcum
    from brs_eksim.v_entri
    where tahun between ${L} and ${Y} and (tahun < ${Y} or bulan <= ${M})
    group by 1, 2`;
  return rows as unknown as AggRow[];
}

const r2 = (x: number) => Math.round(x / 1e4) / 100; // mentah (US$ / kg) -> juta / ribu ton, 2 desimal
const v5 = (r: AggRow | undefined): V5 => (r ? { yoy: r2(r.yoy), prev: r2(r.prev), cur: r2(r.cur), cumL: r2(r.cumL), cum: r2(r.cum) } : ZERO());
const w5 = (r: AggRow | undefined): V5 => (r ? { yoy: r2(r.wyoy), prev: r2(r.wprev), cur: r2(r.wcur), cumL: r2(r.wcumL), cum: r2(r.wcum) } : ZERO());
const fix = (a: V5): V5 => ({ yoy: +a.yoy.toFixed(2), prev: +a.prev.toFixed(2), cur: +a.cur.toFixed(2), cumL: +a.cumL.toFixed(2), cum: +a.cum.toFixed(2) });

function tabelKomoditas(arus: Arus, kind: "hs2" | "negara", rows: AggRow[], total: V5, daftar: string[] | null, labelOf: (k: string, nm: string | null) => string, catatan: string[]): TabelKomoditas {
  const mine = rows.filter((r) => r.arus === arus);
  const all: Baris[] = mine.map((r) => ({ kode: r.k ?? "", label: labelOf(r.k ?? "", r.nm), v: v5(r) }));
  const byK = new Map(all.map((b) => [b.kode, b]));
  let mode: "tetap" | "otomatis" = "tetap";
  let codes = daftar;
  if (!codes) {
    mode = "otomatis";
    codes = [...all].sort((a, b) => b.v.cum - a.v.cum).slice(0, 10).map((b) => b.kode);
  }
  const items = codes.map((k) => byK.get(k) ?? { kode: k, label: labelOf(k, null), v: ZERO() });
  const t10 = items.reduce((a, b) => add(a, b.v), ZERO());
  if (mode === "tetap") {
    // peringatan bila ada kode di luar daftar yang lebih besar dari anggota terkecil
    const minCum = Math.min(...items.map((i) => i.v.cum));
    const lebih = all.filter((b) => !codes!.includes(b.kode) && b.v.cum > minCum).sort((a, b) => b.v.cum - a.v.cum);
    if (lebih.length) {
      catatan.push(`${arus === "E" ? "Ekspor" : "Impor"} menurut ${kind === "hs2" ? "golongan barang" : "negara"}: ${lebih.slice(0, 3).map((b) => b.label).join(", ")} punya nilai kumulatif lebih besar dari anggota terkecil daftar 10 utama tetap, tetapi masuk "Lainnya". Ubah di Pengaturan bila perlu.`);
    }
  }
  return {
    arus, kind, mode, items, all,
    total10: { kode: "T10", label: "", v: t10, jenis: "sub" },
    lainnya: { kode: "LAIN", label: "", v: sub(total, t10), jenis: "sub" },
    total: { kode: "TOT", label: "", v: total, jenis: "total" },
  };
}

/** Baris pelabuhan dibulatkan dari jumlah mentah per nama BRS; "Melalui Sulawesi Tengah" dari jumlah mentah,
 *  "Melalui Provinsi Lain" = Total − Sulawesi Tengah (sesuai LK). */
function tabelPelabuhan(arus: Arus, rows: AggRow[], st: AggRow[], total: Baris, daftar: string[], catatan: string[]): TabelPelabuhan {
  const mine = rows.filter((r) => r.arus === arus && r.k !== "__LAIN");
  const all: Baris[] = mine.map((r) => ({ kode: r.k ?? "", label: r.k ?? "", v: v5(r), w: w5(r) }));
  const byK = new Map(all.map((b) => [b.kode, b]));
  const list = [...daftar];
  for (const b of [...all].sort((a, c) => c.v.cum - a.v.cum)) {
    const nz = b.v.yoy || b.v.prev || b.v.cur || b.v.cumL || b.v.cum || b.w!.prev || b.w!.cur || b.w!.cumL || b.w!.cum;
    if (!list.includes(b.kode) && nz) {
      list.push(b.kode);
      catatan.push(`${arus === "E" ? "Ekspor" : "Impor"} menurut pelabuhan: pelabuhan "${b.kode}" tidak ada di daftar tetap tetapi punya nilai, jadi ditambahkan di akhir tabel.`);
    }
  }
  const rowsOut = list.map((k) => byK.get(k) ?? { kode: k, label: k, v: ZERO(), w: ZERO() });
  const s = st.find((r) => r.arus === arus && r.k === "S");
  const sV = v5(s), sW = w5(s);
  return {
    arus, rows: rowsOut, all,
    sulteng: { kode: "SULTENG", label: "Melalui Sulawesi Tengah", v: sV, w: sW, jenis: "sub" },
    lain: { kode: "LAIN", label: "Melalui Provinsi Lain", v: sub(total.v, sV), w: sub(total.w!, sW), jenis: "sub" },
    total,
  };
}

export async function hitungBrs(tahun: number, bulan: number, opts: { mode?: "tetap" | "otomatis" } = {}): Promise<BrsData> {
  const p = periode(tahun, bulan);
  const catatan: string[] = [];
  const [tot, hs, ng, pl, st, seriRows] = await Promise.all([
    agg("total", p), agg("hs2", p), agg("negara", p), agg("pelabuhan", p), agg("sulteng", p),
    db()`select arus, tahun, bulan, sum(nilai)::float8 as v from brs_eksim.entri
         where (tahun * 12 + bulan) between ${(tahun - 1) * 12 + bulan} and ${tahun * 12 + bulan} group by 1, 2, 3`,
  ]);
  const T = (a: Arus): Baris => {
    const r = tot.find((x) => x.arus === a);
    return { kode: "TOT", label: a === "E" ? "Total Ekspor" : "Total Impor", v: v5(r), w: w5(r), jenis: "total" };
  };
  const total = { E: T("E"), I: T("I") };
  const ada = { E: total.E.v.cur > 0, I: total.I.v.cur > 0 };
  if (!ada.E) catatan.push(`Data ekspor ${p.lCur} belum diunggah.`);
  if (!ada.I) catatan.push(`Data impor ${p.lCur} belum diunggah.`);
  if (!total.E.v.yoy) catatan.push(`Data ekspor ${p.lYoy} (pembanding y-on-y) kosong.`);
  if (!total.I.v.yoy) catatan.push(`Data impor ${p.lYoy} (pembanding y-on-y) kosong.`);

  const useFixed = opts.mode !== "otomatis";
  const d = async (k: string) => (useFixed ? getDaftar(tahun, k) : null);
  const [dEh, dIh, dEn, dIn, pE, pI] = await Promise.all([d("E_hs2"), d("I_hs2"), d("E_negara"), d("I_negara"), getPelList("E"), getPelList("I")]);
  const [hsNames, ngNames] = await Promise.all([
    db()`select hs2, nama from brs_eksim.m_hs_indonesia`,
    db()`select kode_num, coalesce(nama_id, nama) as nm from brs_eksim.m_negara`,
  ]);
  const hsN = new Map(hsNames.map((r) => [r.hs2 as string, r.nama as string]));
  const ngN = new Map(ngNames.map((r) => [r.kode_num as string, r.nm as string]));
  const hsLabel = (k: string, nm: string | null) => nm ?? hsN.get(k) ?? `HS ${k}`;
  const ngLabel = (k: string, nm: string | null) => nm ?? ngN.get(k) ?? `Kode ${k}`;
  for (const r of ng) if (!r.nm && (r.cur || r.cum)) catatan.push(`Kode negara ${r.k} tidak ada di master negara.`);
  for (const r of hs) if (!r.nm && (r.cur || r.cum)) catatan.push(`HS2 ${r.k} tidak punya nama golongan barang.`);

  const seriMap = new Map(seriRows.map((r) => [`${r.arus}-${r.tahun}-${r.bulan}`, Number(r.v)]));
  const seri = Array.from({ length: 13 }, (_, i) => {
    const idx = (tahun - 1) * 12 + (bulan - 1) + i;
    const y = Math.floor(idx / 12), m = (idx % 12) + 1;
    const E = r2(seriMap.get(`E-${y}-${m}`) ?? 0), I = r2(seriMap.get(`I-${y}-${m}`) ?? 0);
    return { label: `${BLN_BRS[m - 1]}'${String(y).slice(2)}`, tahun: y, bulan: m, E, I, NP: +(E - I).toFixed(2) };
  });

  return {
    p, ada, total, seri, catatan,
    hs2: {
      E: tabelKomoditas("E", "hs2", hs, total.E.v, dEh, hsLabel, catatan),
      I: tabelKomoditas("I", "hs2", hs, total.I.v, dIh, hsLabel, catatan),
    },
    negara: {
      E: tabelKomoditas("E", "negara", ng, total.E.v, dEn, ngLabel, catatan),
      I: tabelKomoditas("I", "negara", ng, total.I.v, dIn, ngLabel, catatan),
    },
    pelabuhan: {
      E: tabelPelabuhan("E", pl, st, total.E, pE, catatan),
      I: tabelPelabuhan("I", pl, st, total.I, pI, catatan),
    },
  };
}

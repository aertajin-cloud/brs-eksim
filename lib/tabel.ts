import type { Baris, BrsData, TabelKomoditas, TabelPelabuhan } from "./brs";
import { BULAN, sel } from "./format";

export type HCell = { t: string; cs?: number; rs?: number };
export type TRow = { label: string; nilai: (number | null)[]; teks: string[]; tebal?: boolean };
export type TabelOut = {
  id: string; no: number | string; judul: string;
  header: HCell[][];          // baris judul kolom (tanpa kolom label pada baris ke-2 dst. karena rowspan)
  nomorKolom: string[];       // (1), (2), ...
  rows: TRow[];
};

const J = 1; // nilai di BrsData sudah dalam juta US$ / ribu ton
function komRow(b: Baris, total: number, label?: string, tebal = false): TRow {
  const v = b.v;
  const nilai = [v.yoy / J, v.prev / J, v.cur / J, v.cumL / J, v.cum / J, (v.cur - v.prev) / J, (v.cur - v.yoy) / J, (v.cum - v.cumL) / J, total ? (v.cum / total) * 100 : 0];
  return { label: label ?? b.label, nilai, teks: nilai.map(sel), tebal };
}

function tabelKom(id: string, no: number, judul: string, labelKolom: string, t: TabelKomoditas, d: BrsData, lab: { t10: string; lain: string; total: string }): TabelOut {
  const p = d.p;
  const tc = t.total.v.cum;
  return {
    id, no, judul,
    header: [
      [{ t: labelKolom, rs: 2 }, { t: "Nilai FOB (Juta US$)", cs: 5 }, { t: "Perubahan (Juta US$)", cs: 3 }, { t: "Peranan (%)" }],
      [{ t: p.lYoy }, { t: p.lPrev }, { t: p.lCur }, { t: p.lCumL }, { t: p.lCum }, { t: `${p.lMtm} (m-to-m)` }, { t: `${p.lYoyChg} (y-on-y)` }, { t: `${p.lCtc} (c-to-c)` }, { t: p.lPeranan }],
    ],
    nomorKolom: Array.from({ length: 10 }, (_, i) => `(${i + 1})`),
    rows: [
      ...t.items.map((b) => komRow(b, tc)),
      komRow(t.total10, tc, lab.t10, true),
      komRow(t.lainnya, tc, lab.lain),
      komRow(t.total, tc, lab.total, true),
    ],
  };
}

function pelRow(b: Baris, label?: string, tebal = false): TRow {
  const w = b.w!, v = b.v;
  const nilai = [w.prev / J, w.cur / J, w.cumL / J, w.cum / J, v.prev / J, v.cur / J, v.cumL / J, v.cum / J];
  return { label: label ?? b.label, nilai, teks: nilai.map(sel), tebal };
}

function tabelPel(id: string, no: number, judul: string, labelKolom: string, t: TabelPelabuhan, d: BrsData, ekspor: boolean): TabelOut {
  const p = d.p;
  const sub = [{ t: p.lPrev }, { t: p.lCur }, { t: p.lCumL }, { t: p.lCum }];
  const rows: TRow[] = [];
  if (ekspor) rows.push(pelRow(t.sulteng, undefined, false));
  for (const r of t.rows) rows.push(pelRow(r));
  if (ekspor) rows.push(pelRow(t.lain));
  else if (t.lain.v.cum || t.lain.v.cur || t.lain.v.prev || t.lain.v.cumL) rows.push(pelRow(t.lain, "Pelabuhan di Provinsi Lain"));
  rows.push(pelRow(t.total, ekspor ? "Total Ekspor" : "Total Impor", true));
  return {
    id, no, judul,
    header: [
      [{ t: labelKolom, rs: 2 }, { t: "Volume (Ribu Ton)", cs: 4 }, { t: "Nilai FOB (Juta US$)", cs: 4 }],
      [...sub, ...sub],
    ],
    nomorKolom: Array.from({ length: 9 }, (_, i) => `(${i + 1})`),
    rows,
  };
}

export function semuaTabel(d: BrsData): TabelOut[] {
  const r = d.p.rentang;
  return [
    tabelKom("t1", 1, `Perkembangan Ekspor menurut Komoditas, ${r}`, "Golongan Barang (HS 2 Digit)", d.hs2.E, d,
      { t10: "Total 10 Golongan Barang", lain: "Golongan Barang Lainnya", total: "Total Ekspor" }),
    tabelKom("t2", 2, `Perkembangan Ekspor menurut Tujuan, ${r}`, "Negara/Wilayah/Entitas Tujuan", d.negara.E, d,
      { t10: "Total 10 Negara/Wilayah/Entitas Tujuan Utama", lain: "Negara/Wilayah/Entitas Tujuan Lainnya", total: "Total Ekspor" }),
    tabelPel("t3", 3, `Perkembangan Ekspor menurut Pelabuhan/Bandara Muat, ${r}`, "Pelabuhan/Bandara Muat", d.pelabuhan.E, d, true),
    tabelKom("t4", 4, `Perkembangan Impor menurut Komoditas, ${r}`, "Golongan Barang (HS 2 Digit)", d.hs2.I, d,
      { t10: "Total 10 Golongan Barang", lain: "Golongan Barang Lainnya", total: "Total Impor" }),
    tabelKom("t5", 5, `Perkembangan Impor menurut Asal, ${r}`, "Negara/Wilayah/Entitas Asal", d.negara.I, d,
      { t10: "Total 10 Negara/Wilayah/Entitas Asal Utama", lain: "Negara/Wilayah/Entitas Asal Lainnya", total: "Total Impor" }),
    tabelPel("t6", 6, `Perkembangan Impor menurut Pelabuhan/Bandara Bongkar, ${r}`, "Pelabuhan/Bandara Bongkar", d.pelabuhan.I, d, false),
  ];
}

/** Data Gambar 1 (grafik neraca perdagangan 13 bulan) dalam bentuk tabel. */
export function tabelGambar1(d: BrsData): TabelOut {
  const s = d.seri;
  const line = (label: string, xs: number[]): TRow => ({ label, nilai: xs, teks: xs.map(sel) });
  return {
    id: "g1", no: "Gambar 1",
    judul: `Perkembangan Neraca Perdagangan Sulawesi Tengah, ${BULAN[s[0].bulan - 1]} ${s[0].tahun} – ${d.p.lCur}`,
    header: [[{ t: "Uraian (Juta US$)" }, ...s.map((x) => ({ t: x.label }))]],
    nomorKolom: [],
    rows: [line("Neraca Perdagangan", s.map((x) => x.NP)), line("Ekspor", s.map((x) => x.E)), line("Impor", s.map((x) => x.I))],
  };
}

/** Teks dipisah tab: hanya angka (untuk ditempel ke sel angka tabel InDesign) atau lengkap. */
export function tsv(t: TabelOut, lengkap: boolean): string {
  if (!lengkap) return t.rows.map((r) => r.teks.join("\t")).join("\n");
  return t.rows.map((r) => [r.label, ...r.teks].join("\t")).join("\n");
}

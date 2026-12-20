import "server-only";
import ExcelJS from "exceljs";
import type { BrsData } from "./brs";
import type { Naskah } from "./naskah";
import type { TabelOut } from "./tabel";

const ORANGE = "FFF47B20", ORANGE_LT = "FFFDE7D3";

/** Satu sheet per tabel, tata letak seperti di BRS. Angka berupa teks berformat Indonesia (1.234,56 / "-")
 *  supaya saat disalin ke tabel InDesign hasilnya persis sama. Sheet "Angka" berisi nilai numerik untuk pemeriksaan. */
export async function buatXlsx(d: BrsData, n: Naskah, tabel: TabelOut[], meta: { nomor: string; tanggal: string }): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Penyusun BRS Ekspor Impor";
  const border = { top: { style: "thin" as const, color: { argb: "FFD9D9D9" } }, bottom: { style: "thin" as const, color: { argb: "FFD9D9D9" } }, left: { style: "thin" as const, color: { argb: "FFD9D9D9" } }, right: { style: "thin" as const, color: { argb: "FFD9D9D9" } } };

  for (const t of tabel) {
    const name = typeof t.no === "number" ? `Tabel ${t.no}` : String(t.no);
    const ws = wb.addWorksheet(name, { views: [{ showGridLines: false }] });
    ws.getCell("A1").value = `${typeof t.no === "number" ? `Tabel ${t.no}` : t.no}   ${t.judul}`;
    ws.getCell("A1").font = { bold: true, color: { argb: ORANGE }, size: 12 };
    let r = 3;
    const ncol = 1 + (t.rows[0]?.teks.length ?? 0);
    // header (dengan merge sesuai rowspan/colspan)
    const occupied = new Set<string>();
    t.header.forEach((hr, i) => {
      let c = 1;
      for (const h of hr) {
        while (occupied.has(`${r + i}:${c}`)) c++;
        const cs = h.cs ?? 1, rs = h.rs ?? 1;
        for (let a = 0; a < rs; a++) for (let b = 0; b < cs; b++) occupied.add(`${r + i + a}:${c + b}`);
        if (cs > 1 || rs > 1) ws.mergeCells(r + i, c, r + i + rs - 1, c + cs - 1);
        const cell = ws.getCell(r + i, c);
        cell.value = h.t;
        c += cs;
      }
    });
    for (let i = 0; i < t.header.length; i++) for (let c = 1; c <= ncol; c++) {
      const cell = ws.getCell(r + i, c);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ORANGE } };
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 9 };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = border;
    }
    r += t.header.length;
    if (t.nomorKolom.length) {
      t.nomorKolom.forEach((x, i) => {
        const cell = ws.getCell(r, i + 1);
        cell.value = x; cell.alignment = { horizontal: "center" }; cell.font = { size: 8 };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ORANGE_LT } }; cell.border = border;
      });
      r++;
    }
    for (const row of t.rows) {
      const xr = ws.getRow(r);
      xr.values = [row.label, ...row.teks];
      xr.eachCell({ includeEmpty: true }, (cell, c) => {
        cell.font = { bold: !!row.tebal, size: 9 };
        cell.alignment = { horizontal: c === 1 ? "left" : "right", vertical: "middle", wrapText: c === 1 };
        cell.border = border;
        if (row.tebal) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ORANGE_LT } };
      });
      r++;
    }
    ws.getColumn(1).width = 30;
    for (let c = 2; c <= ncol; c++) ws.getColumn(c).width = 13;
    ws.getRow(3).height = 18;
    ws.getRow(4).height = 54;
    ws.getCell(r + 1, 1).value = "Angka berupa teks berformat BRS. Untuk mengganti angka di InDesign: blok sel angka di tabel InDesign, lalu tempel sel angka yang sama dari sheet ini.";
    ws.getCell(r + 1, 1).font = { italic: true, size: 8, color: { argb: "FF888888" } };
  }

  // Sheet angka numerik (untuk pemeriksaan / rumus)
  const wa = wb.addWorksheet("Angka (numerik)");
  let r = 1;
  for (const t of tabel) {
    wa.getCell(r, 1).value = `${typeof t.no === "number" ? `Tabel ${t.no}` : t.no} ${t.judul}`;
    wa.getCell(r, 1).font = { bold: true };
    r++;
    const last = t.header[t.header.length - 1];
    wa.getRow(r).values = [t.header[0][0].t, ...(t.header.length > 1 ? last.map((h) => h.t) : last.slice(1).map((h) => h.t))];
    wa.getRow(r).font = { bold: true };
    r++;
    for (const row of t.rows) { wa.getRow(r).values = [row.label, ...row.nilai]; r++; }
    r++;
  }
  wa.getColumn(1).width = 40;
  for (let c = 2; c <= 14; c++) { wa.getColumn(c).width = 14; wa.getColumn(c).numFmt = "#,##0.00"; }

  const wi = wb.addWorksheet("Infografis");
  wi.getColumn(1).width = 60; wi.getColumn(2).width = 90;
  wi.addRow([n.judul]).font = { bold: true };
  wi.addRow([`BRS No. ${meta.nomor}, ${meta.tanggal}`]);
  wi.addRow([]);
  for (const x of n.infografis) wi.addRow([x.label, x.nilai]);
  void d;
  return Buffer.from(await wb.xlsx.writeBuffer());
}

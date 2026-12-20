import "server-only";
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, Packer, PageNumber, Paragraph, ShadingType,
  Table, TableCell, TableLayoutType, TableRow, TextRun, VerticalAlign, WidthType,
} from "docx";
import type { BrsData } from "./brs";
import type { Naskah } from "./naskah";
import type { TabelOut } from "./tabel";

const ORANGE = "F47B20", ORANGE_LT = "FDE7D3", FONT = "Arial";
const run = (t: string, o: { bold?: boolean; size?: number; color?: string; italics?: boolean } = {}) =>
  new TextRun({ text: t, font: FONT, size: o.size ?? 22, bold: o.bold, color: o.color, italics: o.italics });
const para = (t: string, o: { bold?: boolean; size?: number; color?: string; after?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {}) =>
  new Paragraph({ children: [run(t, o)], spacing: { after: o.after ?? 120, line: 300 }, alignment: o.align ?? AlignmentType.JUSTIFIED });
const bullet = (t: string) => new Paragraph({ children: [run(t)], bullet: { level: 0 }, spacing: { after: 80, line: 300 }, alignment: AlignmentType.JUSTIFIED });
const heading = (t: string) => new Paragraph({ children: [run(t, { bold: true, size: 26, color: ORANGE })], heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } });

const thin = { style: BorderStyle.SINGLE, size: 2, color: "D9D9D9" };
function cell(t: string, o: { head?: boolean; bold?: boolean; left?: boolean; cs?: number; rs?: number; shade?: string; size?: number; w?: number } = {}) {
  return new TableCell({
    width: o.w ? { size: o.w, type: WidthType.DXA } : undefined,
    children: [new Paragraph({ children: [run(t, { bold: o.head || o.bold, size: o.size ?? 15, color: o.head ? "FFFFFF" : undefined })], alignment: o.left ? AlignmentType.LEFT : o.head ? AlignmentType.CENTER : AlignmentType.RIGHT })],
    columnSpan: o.cs, rowSpan: o.rs, verticalAlign: VerticalAlign.CENTER,
    shading: o.shade ? { type: ShadingType.CLEAR, color: "auto", fill: o.shade } : undefined,
    margins: { top: 40, bottom: 40, left: 70, right: 70 },
    borders: { top: thin, bottom: thin, left: thin, right: thin },
  });
}

export function tabelDocx(t: TabelOut): (Paragraph | Table)[] {
  const nv = t.rows[0]?.teks.length ?? 1;
  const first = nv > 10 ? 1500 : 1900;
  const colW = [first, ...Array(nv).fill(Math.floor((9506 - first) / nv))];
  // lebar sel judul kolom mengikuti posisi kolom (memperhitungkan rowspan/colspan)
  const occ = new Set<string>();
  const head = t.header.map((r, ri) => {
    let c = 0;
    return new TableRow({ tableHeader: true, children: r.map((h) => {
      while (occ.has(`${ri}:${c}`)) c++;
      const cs = h.cs ?? 1, rs = h.rs ?? 1;
      for (let a = 0; a < rs; a++) for (let b = 0; b < cs; b++) occ.add(`${ri + a}:${c + b}`);
      const w = colW.slice(c, c + cs).reduce((x, y) => x + y, 0);
      c += cs;
      return cell(h.t, { head: true, cs: h.cs, rs: h.rs, shade: ORANGE, w });
    }) });
  });
  const nomor = t.nomorKolom.length ? [new TableRow({ children: t.nomorKolom.map((n, i) => cell(n, { shade: ORANGE_LT, size: 14, w: colW[i] })) })] : [];
  const body = t.rows.map((r, i) => new TableRow({
    children: [cell(r.label, { left: true, bold: r.tebal, w: colW[0], shade: r.tebal ? ORANGE_LT : i % 2 ? "FFF6EE" : undefined }), ...r.teks.map((x, j) => cell(x, { bold: r.tebal, w: colW[j + 1], shade: r.tebal ? ORANGE_LT : i % 2 ? "FFF6EE" : undefined }))],
  }));
  const cap = typeof t.no === "number" ? `Tabel ${t.no}   ${t.judul}` : `${t.no}   ${t.judul}`;
  return [
    new Paragraph({ children: [run(cap, { bold: true, color: ORANGE, size: 20 })], spacing: { before: 160, after: 80 }, keepNext: true }),
    new Table({
      rows: [...head, ...nomor, ...body],
      width: { size: 9506, type: WidthType.DXA },
      columnWidths: colW,
      layout: TableLayoutType.FIXED,
    }),
    new Paragraph({ children: [], spacing: { after: 120 } }),
  ];
}

export async function buatDocx(d: BrsData, n: Naskah, tabel: Record<string, TabelOut>, meta: { nomor: string; tanggal: string }): Promise<Buffer> {
  const brsLine = `BRS No. ${meta.nomor}, ${meta.tanggal}`;
  const children: (Paragraph | Table)[] = [
    para("BADAN PUSAT STATISTIK PROVINSI SULAWESI TENGAH", { bold: true, size: 20, align: AlignmentType.LEFT, after: 40 }),
    para(brsLine, { size: 20, align: AlignmentType.LEFT, after: 240 }),
    para(n.judul, { bold: true, size: 36, color: ORANGE, align: AlignmentType.LEFT, after: 200 }),
    ...n.sorotan.map((s) => bullet(s.teks)),
    heading("A. Perkembangan Ekspor"),
    ...n.poinEkspor.map((s) => bullet(s.teks)),
    para(n.pengantar.teks),
  ];
  const sisip = (id?: string) => (id && tabel[id] ? tabelDocx(tabel[id]) : []);
  for (const b of n.bagian) {
    if (b.id === "b4") {
      children.push(heading("B. Perkembangan Impor"));
      for (const s of n.poinImpor) children.push(bullet(s.teks));
    }
    children.push(heading(b.judul));
    for (const p of b.sebelum) children.push(para(p.teks));
    children.push(...sisip(b.tabel));
    for (const p of b.sesudah) children.push(para(p.teks));
  }
  children.push(heading("Angka untuk Gambar 2 (Infografis)"));
  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: n.infografis.map((x) => new TableRow({ children: [cell(x.label, { left: true, size: 18 }), cell(x.nilai, { left: true, size: 18, bold: true })] })),
  }));

  const doc = new Document({
    creator: "Penyusun BRS Ekspor Impor",
    title: n.judul,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1300, left: 1200, right: 1200 } } },
      headers: { default: new Header({ children: [new Paragraph({ children: [run(`${n.judul}`, { size: 16, color: "888888" })], alignment: AlignmentType.RIGHT })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ children: [run(brsLine + "   ", { size: 16, color: "888888" }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: ORANGE })], alignment: AlignmentType.RIGHT })] }) },
      children,
    }],
  });
  void d;
  return Packer.toBuffer(doc);
}

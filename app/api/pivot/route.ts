import ExcelJS from "exceljs";
import { type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";

import { DIMS, getYears, MEASURES, measValue, parsePivot, runPivot } from "@/lib/pivot";

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (!(await getSession())) return new Response("Belum login", { status: 401 });
  const sp: Record<string, string[]> = {};
  for (const [k, v] of req.nextUrl.searchParams.entries()) (sp[k] ??= []).push(v);
  const p = parsePivot(sp, await getYears());
  const pv = await runPivot({ ...p, top: 100000 });
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Pivot");
  ws.addRow([`Pivot ${p.arus === "E" ? "ekspor" : p.arus === "I" ? "impor" : "ekspor + impor"} · baris: ${DIMS[p.rows].label}${p.cols ? ` · kolom: ${DIMS[p.cols].label}` : ""} · tahun ${p.years.join(", ")} · bulan ${p.b1}–${p.b2}${p.hs ? ` · HS ${p.hs}` : ""}${p.q ? ` · cari "${p.q}"` : ""}`]);
  const tot = pv.colKeys.length > 1;
  const cols = [...pv.colKeys, ...(tot ? [{ k: "__t", label: "Total" }] : [])];
  ws.addRow([DIMS[p.rows].label, ...cols.flatMap((c) => p.meas.map((m) => (p.meas.length > 1 || p.cols ? `${c.label} · ${MEASURES[m].label}` : MEASURES[m].label)))]);
  const line = (label: string, get: (k: string) => Parameters<typeof measValue>[0]) =>
    ws.addRow([label, ...cols.flatMap((c) => p.meas.map((m) => measValue(get(c.k), m)))]);
  line("Total", (k) => (k === "__t" ? pv.grand : pv.colTotals.get(k))).font = { bold: true };
  for (const r of pv.rows) {
    line(r.label, (k) => (k === "__t" ? r.total : r.cells.get(k)));
    for (const c of r.children ?? []) line(`    ${c.label}`, (k) => (k === "__t" ? c.total : c.cells.get(k)));
  }
  ws.getRow(1).font = { bold: true }; ws.getRow(2).font = { bold: true };
  ws.getColumn(1).width = 50;
  for (let i = 2; i <= cols.length * p.meas.length + 1; i++) { ws.getColumn(i).width = 18; ws.getColumn(i).numFmt = "#,##0.00"; }
  ws.views = [{ state: "frozen", xSplit: 1, ySplit: 2 }];
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Pivot ekspor impor.xlsx"`,
    },
  });
}

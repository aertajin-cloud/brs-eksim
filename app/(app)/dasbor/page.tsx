import Link from "next/link";
import { BarChart } from "@/lib/chart";
import { hitungBrs } from "@/lib/brs";
import { bulanan, rincian, type Rinci } from "@/lib/dasbor";
import { BLN, BULAN, n2, pct } from "@/lib/format";
import { bacaParams } from "@/lib/siapkan";
import { GrafikNeraca } from "@/lib/brs-view";
import { AutoForm } from "../pivot/autoform";

export const dynamic = "force-dynamic";

const g = (a: number, b: number) => (b ? (a / b - 1) * 100 : null);
const G = ({ v }: { v: number | null }) => <span className={v == null ? "" : v >= 0 ? "up" : "down"}>{pct(v)}</span>;

const DIMS = {
  hs2: "Golongan barang (HS2)", hs4: "HS4", negara: "Negara", pelabuhan: "Pelabuhan", benua: "Benua / kawasan",
  migas: "Migas / non-migas", sektor: "Sektor", kelimpor: "Golongan penggunaan barang (impor)", moda: "Moda",
} as const;
type DimK = keyof typeof DIMS;

function TabelRinci({ judul, rows, total, top = 10 }: { judul: string; rows: Rinci[]; total: { cur: number; cum: number }; top?: number }) {
  const s = [...rows].sort((a, b) => b.cur - a.cur);
  const shown = s.slice(0, top);
  const rest = s.slice(top);
  const sum = (xs: Rinci[], k: keyof Rinci) => xs.reduce((a, r) => a + (r[k] as number), 0);
  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ padding: "10px 12px", fontWeight: 600 }}>{judul}</div>
      <div className="tbl-wrap" style={{ border: 0, borderRadius: 0, maxHeight: 460 }}>
        <table>
          <thead><tr><th className="l">Uraian</th><th>Bulan ini</th><th>Peran</th><th>m-to-m</th><th>y-on-y</th><th>Kumulatif</th><th>c-to-c</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.k}>
                <td className="l wrap" style={{ minWidth: 160 }}>{r.k}</td><td>{n2(r.cur / 1e6)}</td><td>{n2(total.cur ? (r.cur / total.cur) * 100 : 0)}%</td>
                <td><G v={g(r.cur, r.prev)} /></td><td><G v={g(r.cur, r.yoy)} /></td><td>{n2(r.cum / 1e6)}</td><td><G v={g(r.cum, r.cumL)} /></td>
              </tr>
            ))}
            {rest.length > 0 && (
              <tr className="sub"><td className="l">Lainnya ({rest.length})</td><td>{n2(sum(rest, "cur") / 1e6)}</td><td>{n2(total.cur ? (sum(rest, "cur") / total.cur) * 100 : 0)}%</td>
                <td><G v={g(sum(rest, "cur"), sum(rest, "prev"))} /></td><td><G v={g(sum(rest, "cur"), sum(rest, "yoy"))} /></td><td>{n2(sum(rest, "cum") / 1e6)}</td><td><G v={g(sum(rest, "cum"), sum(rest, "cumL"))} /></td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default async function Dasbor({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const sp = await searchParams;
  const { prm, tersedia } = await bacaParams(sp);
  if (!tersedia.length) return <div><h1>Dashboard Ekspor Impor</h1><p className="muted">Belum ada data. <Link href="/unggah">Unggah DBF</Link>.</p></div>;
  const one = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[])[0] : (sp[k] as string | undefined));
  const dim = (one("dim") && one("dim")! in DIMS ? one("dim") : "hs2") as DimK;
  const top = [10, 20, 50].includes(Number(one("top"))) ? Number(one("top")) : 10;
  const Y = prm.tahun, M = prm.bulan;
  const [d, rE, rI, bl] = await Promise.all([hitungBrs(Y, M), rincian("E", dim, Y, M), rincian("I", dim, Y, M), bulanan([Y - 2, Y - 1, Y])]);
  const E = d.total.E.v, I = d.total.I.v; // juta US$
  const np = E.cur - I.cur, npL = E.yoy - I.yoy, npP = E.prev - I.prev;
  const ser = (a: "E" | "I", y: number) => Array.from({ length: 12 }, (_, i) => { const r = bl.find((x) => x.arus === a && x.tahun === y && x.bulan === i + 1); return r ? r.v / 1e6 : null; });
  const totRaw = (rs: Rinci[]) => ({ cur: rs.reduce((a, r) => a + r.cur, 0), cum: rs.reduce((a, r) => a + r.cum, 0) });

  return (
    <div>
      <div className="head">
        <div>
          <h1>Dashboard Ekspor Impor</h1>
          <div className="muted">Analisis internal · {BULAN[M - 1]} {Y} · nilai dalam juta US$</div>
        </div>
        <AutoForm>
          <div className="row">
            <label>Bulan data
              <select name="periode" defaultValue={`${Y}-${M}`}>
                {tersedia.map((t) => <option key={`${t.tahun}-${t.bulan}`} value={`${t.tahun}-${t.bulan}`}>{BULAN[t.bulan - 1]} {t.tahun}</option>)}
              </select>
            </label>
            <label>Rincian menurut
              <select name="dim" defaultValue={dim}>{Object.entries(DIMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label>Tampilkan
              <select name="top" defaultValue={top}>{[10, 20, 50].map((n) => <option key={n} value={n}>{n} teratas</option>)}</select>
            </label>
          </div>
        </AutoForm>
      </div>

      <div className="kpis">
        <div className="card kpi"><div className="muted">Ekspor {BLN[M - 1]} {Y}</div><div className="v">{n2(E.cur)}</div><div className="s">m-to-m <G v={g(E.cur, E.prev)} /> · y-on-y <G v={g(E.cur, E.yoy)} /></div></div>
        <div className="card kpi"><div className="muted">Impor {BLN[M - 1]} {Y}</div><div className="v">{n2(I.cur)}</div><div className="s">m-to-m <G v={g(I.cur, I.prev)} /> · y-on-y <G v={g(I.cur, I.yoy)} /></div></div>
        <div className="card kpi"><div className="muted">Neraca {BLN[M - 1]} {Y}</div><div className="v">{np >= 0 ? "Surplus " : "Defisit "}{n2(Math.abs(np))}</div><div className="s">bulan lalu {n2(npP)} · tahun lalu {n2(npL)}</div></div>
        <div className="card kpi"><div className="muted">Ekspor Jan–{BLN[M - 1]} {Y}</div><div className="v">{n2(E.cum)}</div><div className="s">c-to-c <G v={g(E.cum, E.cumL)} /></div></div>
        <div className="card kpi"><div className="muted">Impor Jan–{BLN[M - 1]} {Y}</div><div className="v">{n2(I.cum)}</div><div className="s">c-to-c <G v={g(I.cum, I.cumL)} /></div></div>
        <div className="card kpi"><div className="muted">Neraca Jan–{BLN[M - 1]} {Y}</div><div className="v">{n2(E.cum - I.cum)}</div><div className="s">tahun lalu {n2(E.cumL - I.cumL)}</div></div>
      </div>

      <h2>Neraca perdagangan 13 bulan terakhir</h2>
      <GrafikNeraca seri={d.seri} />

      <div className="grid2" style={{ marginTop: 14 }}>
        <div className="card"><strong>Ekspor bulanan</strong><BarChart labels={BLN} series={[{ label: String(Y - 2), color: "#e9d3c0", values: ser("E", Y - 2) }, { label: String(Y - 1), color: "#f4a96b", values: ser("E", Y - 1) }, { label: String(Y), color: "#c2560c", values: ser("E", Y) }]} /></div>
        <div className="card"><strong>Impor bulanan</strong><BarChart labels={BLN} series={[{ label: String(Y - 2), color: "#d9e8c7", values: ser("I", Y - 2) }, { label: String(Y - 1), color: "#a9d27a", values: ser("I", Y - 1) }, { label: String(Y), color: "#5a8f22", values: ser("I", Y) }]} /></div>
      </div>

      <h2>Rincian menurut {DIMS[dim].toLowerCase()}</h2>
      <div className="grid2">
        <TabelRinci judul={`Ekspor · ${DIMS[dim]}`} rows={rE} total={totRaw(rE)} top={top} />
        <TabelRinci judul={`Impor · ${DIMS[dim]}`} rows={rI} total={totRaw(rI)} top={top} />
      </div>
      <p className="muted" style={{ marginTop: 10 }}>Untuk tabulasi bebas (baris × kolom, filter HS, unduh Excel) gunakan menu <Link href="/pivot">Pivot</Link>.</p>
    </div>
  );
}

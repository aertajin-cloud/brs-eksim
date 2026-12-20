
import { BULAN } from "@/lib/format";
import { DIMS, getYears, MEASURES, measValue, parsePivot, pivotQuery, runPivot, type DimKey, type MeasKey } from "@/lib/pivot";
import { AutoForm } from "./autoform";

export const dynamic = "force-dynamic";

const fmt = (v: number | null, dec: number) =>
  v == null || !isFinite(v) ? "–" : v.toLocaleString("id-ID", { minimumFractionDigits: dec, maximumFractionDigits: dec });

export default async function PivotPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const sp = await searchParams;
  const all = await getYears();
  const p = parsePivot(sp, all);
  const pv = await runPivot(p);
  const dimOpts = Object.entries(DIMS) as [DimKey, (typeof DIMS)[DimKey]][];
  const multi = p.meas.length > 1;
  const showRowTotal = pv.colKeys.length > 1;
  return (
    <div>
      <h1>Pivot ekspor impor</h1>
      <p className="muted">Tabel pivot dari seluruh data yang sudah diunggah. Pilih data, baris, kolom, dan ukuran; tabel langsung berubah setiap kali pilihan diganti.</p>
      <AutoForm>
        <div className="pivot-grid">
          <label>Data
            <select name="a" defaultValue={p.arus}><option value="E">Ekspor</option><option value="I">Impor</option><option value="EI">Ekspor + impor</option></select>
          </label>
          <label>Baris
            <select name="r" defaultValue={p.rows}>{dimOpts.map(([k, d]) => <option key={k} value={k}>{d.label}</option>)}</select>
          </label>
          <label>Kolom
            <select name="c" defaultValue={p.cols ?? "none"}>
              <option value="none">— tanpa kolom (total saja) —</option>
              {dimOpts.map(([k, d]) => <option key={k} value={k} disabled={k === p.rows}>{d.label}</option>)}
            </select>
          </label>
          <label>Bulan dari
            <select name="b1" defaultValue={p.b1}>{BULAN.map((b, i) => <option key={i} value={i + 1}>{b}</option>)}</select>
          </label>
          <label>s.d.
            <select name="b2" defaultValue={p.b2}>{BULAN.map((b, i) => <option key={i} value={i + 1}>{b}</option>)}</select>
          </label>
          <label>Tampilkan
            <select name="top" defaultValue={p.top}>{[10, 25, 50, 100, 500].map((n) => <option key={n} value={n}>{n} baris teratas</option>)}</select>
          </label>
          <label>Urutkan baris
            <select name="s" defaultValue={p.sort}><option value="nilai">Nilai terbesar</option><option value="kode">Kode / abjad</option></select>
          </label>
        </div>
        <div className="row" style={{ marginTop: 10, gap: 16, alignItems: "flex-start" }}>
          <fieldset className="chips">
            <legend>Ukuran</legend>
            {(Object.entries(MEASURES) as [MeasKey, (typeof MEASURES)[MeasKey]][]).map(([k, m]) => (
              <label key={k} className="chk"><input type="checkbox" name="m" value={k} defaultChecked={p.meas.includes(k)} /> {m.label}</label>
            ))}
          </fieldset>
          {(p.rows === "hs2" || p.rows === "hs4") && (
            <fieldset className="chips">
              <legend>Rincian</legend>
              <label className="chk"><input type="checkbox" name="sub" value="1" defaultChecked={p.sub} /> Tampilkan HS8 di bawah semua {DIMS[p.rows].label}</label>
              {p.open.map((k) => <input key={k} type="hidden" name="buka" value={k} />)}
            </fieldset>
          )}
          <fieldset className="chips">
            <legend>Tahun</legend>
            {all.map((y) => <label key={y} className="chk"><input type="checkbox" name="th" value={y} defaultChecked={p.years.includes(y)} /> {y}</label>)}
          </fieldset>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <label>Filter HS (kode, rentang, !kecualikan)<input name="hs" defaultValue={p.hs} placeholder="mis. 72-81, 2701, !7501" /></label>
          <label style={{ flex: 1 }}>Cari (nama barang, negara, pelabuhan, sub lapangan usaha)<input name="q" defaultValue={p.q} placeholder="mis. China, nickel, Morowali" /></label>
          <button type="submit" className="secondary">Terapkan filter</button>
          <a className="btn secondary" href="/pivot">Atur ulang</a>
          <a className="btn" href={`/api/pivot?${pivotQuery(p)}`}>Unduh Excel</a>
        </div>
      </AutoForm>

      <p className="muted" style={{ margin: "10px 0 6px" }}>
        {pv.rowCount.toLocaleString("id-ID")} {DIMS[p.rows].label.toLowerCase()}
        {pv.rowCount > pv.rows.length ? `, ditampilkan ${pv.rows.length} teratas` : ""}
        {p.cols ? ` × ${pv.colKeys.length} ${DIMS[p.cols].label.toLowerCase()}` : ""}
        {pv.colsTruncated ? ` (${pv.colsTruncated} kolom lain tidak ditampilkan, hanya 40 terbesar)` : ""}
        {" · "}{p.arus === "E" ? "Ekspor" : p.arus === "I" ? "Impor" : "Ekspor + impor"} · {p.years.join(", ")} · {BULAN[p.b1 - 1]}–{BULAN[p.b2 - 1]}
      </p>
      <div className="tbl-wrap" style={{ maxHeight: "70vh" }}>
        <table className="pivot">
          <thead>
            <tr>
              <th className="l sticky-col" rowSpan={multi ? 2 : 1}>{DIMS[p.rows].label}{p.cols ? ` \\ ${DIMS[p.cols].label}` : ""}</th>
              {pv.colKeys.map((c) => <th key={c.k} colSpan={multi ? p.meas.length : 1} className={multi ? "grp" : ""} title={c.label}>{multi || p.cols ? c.label : MEASURES[p.meas[0]].label}</th>)}
              {showRowTotal && <th colSpan={multi ? p.meas.length : 1} className="grp tot">Total</th>}
            </tr>
            {multi && (
              <tr>
                {[...pv.colKeys, ...(showRowTotal ? [{ k: "__t" }] : [])].flatMap((c) => p.meas.map((m) => <th key={c.k + m} className="sub">{MEASURES[m].label}</th>))}
              </tr>
            )}
            {!multi && p.cols && <tr><th className="sub l sticky-col" style={{ top: 34 }}>{MEASURES[p.meas[0]].label}</th>{pv.colKeys.map((c) => <th key={c.k} className="sub"></th>)}{showRowTotal && <th className="sub"></th>}</tr>}
          </thead>
          <tbody>
            <tr className="total">
              <td className="l sticky-col">Total</td>
              {pv.colKeys.flatMap((c) => p.meas.map((m) => <td key={c.k + m}>{fmt(measValue(pv.colTotals.get(c.k), m), MEASURES[m].dec)}</td>))}
              {showRowTotal && p.meas.map((m) => <td key={"g" + m} className="tot">{fmt(measValue(pv.grand, m), MEASURES[m].dec)}</td>)}
            </tr>
            {pv.rows.flatMap((r) => {
              const isOpen = !!r.children;
              const toggle = () => {
                const open = new Set(p.open);
                if (open.has(r.k)) open.delete(r.k); else open.add(r.k);
                return `?${pivotQuery({ ...p, sub: p.sub && !isOpen ? true : false, open: p.sub && isOpen ? pv.rows.filter((x) => x.k !== r.k && x.children).map((x) => x.k) : [...open] })}`;
              };
              const cells = (row: typeof r, cls = "") => (
                <>
                  {pv.colKeys.flatMap((c) => p.meas.map((m) => {
                    const v = measValue(row.cells.get(c.k), m);
                    return <td key={c.k + m} className={(v ? "" : "zero") + cls}>{fmt(v, MEASURES[m].dec)}</td>;
                  }))}
                  {showRowTotal && p.meas.map((m) => <td key={"t" + m} className="tot">{fmt(measValue(row.total, m), MEASURES[m].dec)}</td>)}
                </>
              );
              return [
                <tr key={r.k} className={isOpen ? "sel" : ""}>
                  <td className="l sticky-col wrap" title={r.label}>
                    {pv.drill ? <a href={toggle()} title={isOpen ? "Tutup rincian HS8" : "Tampilkan HS8"}>{isOpen ? "▾" : "▸"} {r.label}</a> : r.label}
                  </td>
                  {cells(r)}
                </tr>,
                ...(r.children ?? []).map((c) => (
                  <tr key={r.k + "/" + c.k} className="sub">
                    <td className="l sticky-col wrap" style={{ paddingLeft: 26 }} title={c.label}>{c.label}</td>
                    {cells(c)}
                  </tr>
                )),
              ];
            })}
            {!pv.rows.length && <tr><td className="l muted" colSpan={99}>Tidak ada data untuk pilihan ini.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import type { TabelOut } from "./tabel";
import { tsv } from "./tabel";
import { Salin } from "./copy";

/** Tabel bergaya BRS (header oranye) dengan tombol salin untuk InDesign. */
export function TabelBrs({ t }: { t: TabelOut }) {
  const cap = typeof t.no === "number" ? `Tabel ${t.no}` : t.no;
  return (
    <div className="brs-tabel">
      <div className="brs-cap">
        <span className="no">{cap}</span>
        <span className="jd">{t.judul}</span>
        <span className="act">
          <Salin teks={tsv(t, false)} label="Salin angka (InDesign)" />
          <Salin teks={tsv(t, true)} label="Salin tabel + label" />
        </span>
      </div>
      <div className="tbl-wrap" style={{ maxHeight: "none" }}>
        <table className="brs">
          <thead>
            {t.header.map((r, i) => (
              <tr key={i}>{r.map((h, j) => <th key={j} colSpan={h.cs} rowSpan={h.rs} className={i === 0 && j === 0 ? "l" : ""}>{h.t}</th>)}</tr>
            ))}
            {t.nomorKolom.length > 0 && <tr className="nomor">{t.nomorKolom.map((n) => <th key={n}>{n}</th>)}</tr>}
          </thead>
          <tbody>
            {t.rows.map((r, i) => (
              <tr key={i} className={r.tebal ? "tebal" : ""}>
                <td className="l">{r.label}</td>
                {r.teks.map((x, j) => <td key={j} className={r.nilai[j] != null && r.nilai[j]! < 0 ? "neg" : ""}>{x}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Grafik Gambar 1: batang neraca + garis ekspor & impor. */
export function GrafikNeraca({ seri }: { seri: { label: string; E: number; I: number; NP: number }[] }) {
  const W = 760, H = 260, pl = 50, pr = 10, pt = 14, pb = 28;
  const rawHi = Math.max(...seri.flatMap((s) => [s.E, s.I, s.NP]), 1);
  const rawLo = Math.min(0, ...seri.map((s) => s.NP));
  const mag = Math.pow(10, Math.floor(Math.log10((rawHi - rawLo) / 5)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((st) => (rawHi - rawLo) / st <= 6) ?? mag * 10;
  const hi = Math.ceil(rawHi / step) * step, lo = Math.floor(rawLo / step) * step;
  const n = seri.length, gw = (W - pl - pr) / n;
  const x = (i: number) => pl + gw * i + gw / 2;
  const y = (v: number) => pt + ((hi - v) * (H - pt - pb)) / (hi - lo);
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + step * i);
  const f = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
  const line = (k: "E" | "I") => seri.map((s, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(s[k]).toFixed(1)}`).join(" ");
  return (
    <div className="card" style={{ padding: 12 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Perkembangan neraca perdagangan">
        {ticks.map((t, i) => (
          <g key={i}><line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} stroke="#eee" /><text x={pl - 6} y={y(t) + 4} fontSize="10" textAnchor="end" fill="#777">{f.format(t)}</text></g>
        ))}
        {seri.map((s, i) => {
          const top = y(Math.max(s.NP, 0)), bot = y(Math.min(s.NP, 0));
          return <rect key={i} x={x(i) - gw * 0.2} y={top} width={gw * 0.4} height={Math.max(1, bot - top)} fill={s.NP >= 0 ? "#F47B20" : "#c0392b"}><title>{`${s.label} neraca ${s.NP.toFixed(2)}`}</title></rect>;
        })}
        <path d={line("E")} fill="none" stroke="#6b1f2a" strokeWidth={2} />
        <path d={line("I")} fill="none" stroke="#8cc63f" strokeWidth={2} />
        {seri.map((s, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(s.E)} r={3} fill="#fff" stroke="#6b1f2a" />
            <circle cx={x(i)} cy={y(s.I)} r={3} fill="#fff" stroke="#8cc63f" />
            <text x={x(i)} y={H - 10} fontSize="10" textAnchor="middle" fill="#555">{s.label}</text>
          </g>
        ))}
      </svg>
      <div className="row" style={{ gap: 18, fontSize: 12 }}>
        <span><i className="lg" style={{ background: "#F47B20" }} /> Neraca Perdagangan</span>
        <span><i className="lg" style={{ background: "#6b1f2a", height: 3 }} /> Ekspor</span>
        <span><i className="lg" style={{ background: "#8cc63f", height: 3 }} /> Impor</span>
      </div>
    </div>
  );
}

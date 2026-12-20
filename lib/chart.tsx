type S = { label: string; color: string; values: (number | null)[]; dash?: boolean };

/** Grafik garis SVG sederhana (dirender di server). */
export function LineChart({ series, labels, height = 180 }: { series: S[]; labels: string[]; height?: number }) {
  const W = 700, H = height, pl = 58, pr = 12, pt = 12, pb = 26;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null && isFinite(v)));
  if (!all.length) return <p className="muted">Belum ada angka untuk digambar.</p>;
  let lo = Math.min(...all), hi = Math.max(...all);
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const n = labels.length;
  const x = (i: number) => pl + (n <= 1 ? 0 : (i * (W - pl - pr)) / (n - 1));
  const y = (v: number) => pt + ((hi - v) * (H - pt - pb)) / (hi - lo);
  const ticks = Array.from({ length: 4 }, (_, i) => lo + ((hi - lo) * i) / 3);
  const fmt = Math.max(Math.abs(hi), Math.abs(lo)) >= 1e5
    ? new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 })
    : new Intl.NumberFormat("id-ID", { maximumFractionDigits: hi - lo < 20 ? 1 : 0 });
  const path = (vals: (number | null)[]) => {
    let d = "", pen = false;
    vals.forEach((v, i) => {
      if (v == null || !isFinite(v)) { pen = false; return; }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)} `; pen = true;
    });
    return d;
  };
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img">
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} stroke="#e6ebf2" />
            <text x={pl - 6} y={y(t) + 4} fontSize="10" textAnchor="end" fill="#5d6b7e">{fmt.format(t)}</text>
          </g>
        ))}
        {labels.map((l, i) => (n <= 12 || i % Math.ceil(n / 12) === 0) && <text key={i} x={x(i)} y={H - 8} fontSize="10" textAnchor="middle" fill="#5d6b7e">{l}</text>)}
        {series.map((s) => <path key={s.label} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray={s.dash ? "5 4" : undefined} />)}
      </svg>
      <div className="row" style={{ gap: 16, fontSize: 12 }}>
        {series.map((s) => <span key={s.label}><span style={{ display: "inline-block", width: 14, height: 3, background: s.color, verticalAlign: "middle", marginRight: 6 }} />{s.label}</span>)}
      </div>
    </div>
  );
}

/** Grafik batang berkelompok (per label, satu batang per seri). */
export function BarChart({ series, labels, height = 220 }: { series: S[]; labels: string[]; height?: number }) {
  const W = 760, H = height, pl = 58, pr = 10, pt = 12, pb = 34;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null && isFinite(v)));
  if (!all.length) return <p className="muted">Belum ada angka untuk digambar.</p>;
  const hi = Math.max(0, ...all) * 1.08 || 1;
  const lo = Math.min(0, ...all) * 1.08;
  const y = (v: number) => pt + ((hi - v) * (H - pt - pb)) / (hi - lo);
  const groupW = (W - pl - pr) / labels.length;
  const gap = Math.min(10, groupW * 0.2);
  const barW = Math.max(2, (groupW - gap) / series.length);
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);
  const fmt = Math.max(Math.abs(hi), Math.abs(lo)) >= 1e5
    ? new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 })
    : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
  const full = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img">
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} stroke="#e6ebf2" />
            <text x={pl - 6} y={y(t) + 4} fontSize="10" textAnchor="end" fill="#5d6b7e">{fmt.format(t)}</text>
          </g>
        ))}
        {labels.map((l, i) => (
          <g key={i}>
            {series.map((s, j) => {
              const v = s.values[i];
              if (v == null || !isFinite(v)) return null;
              const x = pl + i * groupW + gap / 2 + j * barW;
              const top = y(Math.max(v, 0)), bot = y(Math.min(v, 0));
              return (
                <rect key={j} x={x} y={top} width={barW - 1} height={Math.max(1, bot - top)} fill={s.color} rx={1.5}>
                  <title>{`${s.label} · ${l}: ${full.format(v)}`}</title>
                </rect>
              );
            })}
            <text x={pl + i * groupW + groupW / 2} y={H - 18} fontSize="10" textAnchor="middle" fill="#5d6b7e">{l.length > 12 ? l.slice(0, 11) + "…" : l}</text>
          </g>
        ))}
        <line x1={pl} x2={W - pr} y1={y(0)} y2={y(0)} stroke="#9aa7b8" />
      </svg>
      <div className="row" style={{ gap: 16, fontSize: 12 }}>
        {series.map((s) => <span key={s.label}><span style={{ display: "inline-block", width: 12, height: 12, background: s.color, borderRadius: 2, verticalAlign: "middle", marginRight: 6 }} />{s.label}</span>)}
      </div>
    </div>
  );
}

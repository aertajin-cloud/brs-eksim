import Uploader from "./uploader";
import { db } from "@/lib/db";
import { BULAN, n0, n2 } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function UnggahPage({ searchParams }: { searchParams: Promise<{ arus?: string }> }) {
  const sp = await searchParams;
  const [ringkas, riwayat] = await Promise.all([
    db()`select arus, tahun, bulan, count(*)::int as n, sum(nilai)::float8 as v, sum(berat)::float8 as w from brs_eksim.entri group by 1, 2, 3 order by 2 desc, 3 desc, 1`,
    db()`select u.id, u.arus, u.nama_file, u.periode, u.jumlah_baris, u.total_nilai, u.sumber, u.created_at, us.nama, us.username
         from brs_eksim.uploads u left join brs_eksim.users us on us.id = u.user_id order by u.id desc limit 15`,
  ]);
  type R = (typeof ringkas)[number];
  const per = new Map<string, { tahun: number; bulan: number; E?: R; I?: R }>();
  for (const r of ringkas) {
    const k = `${r.tahun}-${r.bulan}`;
    const x: { tahun: number; bulan: number; E?: R; I?: R } = per.get(k) ?? { tahun: r.tahun as number, bulan: r.bulan as number };
    x[r.arus as "E" | "I"] = r;
    per.set(k, x);
  }
  return (
    <div>
      <h1>Unggah DBF</h1>
      <p className="muted">Pilih ekspor atau impor, lalu unggah file DBF bulanan. File dibaca di peramban, kolom dikenali otomatis, lalu disimpan. Mengunggah ulang periode yang sama akan mengganti data periode itu.</p>
      <Uploader awal={sp.arus === "I" ? "I" : "E"} />

      <h2>Data tersimpan per bulan</h2>
      <div className="tbl-wrap" style={{ maxHeight: 420 }}>
        <table>
          <thead>
            <tr><th className="l" rowSpan={2}>Periode</th><th colSpan={3} style={{ textAlign: "center" }}>Ekspor</th><th colSpan={3} style={{ textAlign: "center" }}>Impor</th><th rowSpan={2}>Neraca (juta US$)</th></tr>
            <tr><th>Baris</th><th>Nilai (juta US$)</th><th>Berat (ribu ton)</th><th>Baris</th><th>Nilai (juta US$)</th><th>Berat (ribu ton)</th></tr>
          </thead>
          <tbody>
            {[...per.values()].map((p) => (
              <tr key={`${p.tahun}-${p.bulan}`}>
                <td className="l">{BULAN[p.bulan - 1]} {p.tahun}</td>
                <td>{p.E ? n0(p.E.n) : <span className="badge warn">belum</span>}</td><td>{p.E ? n2(p.E.v / 1e6) : "–"}</td><td>{p.E ? n2(p.E.w / 1e6) : "–"}</td>
                <td>{p.I ? n0(p.I.n) : <span className="badge warn">belum</span>}</td><td>{p.I ? n2(p.I.v / 1e6) : "–"}</td><td>{p.I ? n2(p.I.w / 1e6) : "–"}</td>
                <td>{p.E && p.I ? n2((p.E.v - p.I.v) / 1e6) : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Riwayat unggah</h2>
      <div className="tbl-wrap" style={{ maxHeight: 360 }}>
        <table>
          <thead><tr><th className="l">Waktu</th><th className="l">Jenis</th><th className="l">File</th><th className="l">Periode</th><th>Baris</th><th>Nilai (juta US$)</th><th className="l">Oleh</th></tr></thead>
          <tbody>
            {riwayat.map((u) => (
              <tr key={u.id}>
                <td className="l">{new Date(u.created_at).toLocaleString("id-ID", { timeZone: "Asia/Makassar" })}</td>
                <td className="l">{u.arus === "E" ? "Ekspor" : "Impor"}</td>
                <td className="l">{u.nama_file}</td><td className="l">{u.periode}</td>
                <td>{n0(u.jumlah_baris)}</td><td>{n2(Number(u.total_nilai) / 1e6)}</td>
                <td className="l">{u.sumber === "lk" ? "data historis LK" : u.nama || u.username || "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

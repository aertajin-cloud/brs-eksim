import Link from "next/link";
import { BULAN } from "@/lib/format";
import { bacaParams, siapkanBrs } from "@/lib/siapkan";
import { GrafikNeraca, TabelBrs } from "@/lib/brs-view";
import { Salin } from "@/lib/copy";
import { PeriodeSelect } from "@/lib/periode-select";
import type { Paragraf } from "@/lib/naskah";

export const dynamic = "force-dynamic";

function P({ p, poin }: { p: Paragraf; poin?: boolean }) {
  return (
    <div className={"para" + (poin ? " poin" : "")}>
      <p>{p.teks}</p>
      <Salin teks={p.teks} />
    </div>
  );
}

export default async function PenyusunanPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const sp = await searchParams;
  const { prm, tersedia } = await bacaParams(sp);
  if (!tersedia.length) {
    return (
      <div>
        <h1>Penyusunan BRS</h1>
        <p className="muted">Belum ada data. Mulai dengan <Link href="/unggah">mengunggah DBF ekspor dan impor</Link>.</p>
      </div>
    );
  }
  const { d, naskah, tabel, meta } = await siapkanBrs(prm);
  const T = Object.fromEntries(tabel.map((t) => [t.id, t]));
  const q = new URLSearchParams({ tahun: String(prm.tahun), bulan: String(prm.bulan), nomor: prm.nomor, tanggal: prm.tanggal, mode: prm.mode });
  const semuaTeks = [
    naskah.judul, "", ...naskah.sorotan.map((s) => "• " + s.teks), "", "A. Perkembangan Ekspor", ...naskah.poinEkspor.map((s) => "• " + s.teks), "", naskah.pengantar.teks,
    ...naskah.bagian.flatMap((b) => [
      ...(b.id === "b4" ? ["", "B. Perkembangan Impor", ...naskah.poinImpor.map((s) => "• " + s.teks)] : []),
      "", b.judul, ...b.sebelum.map((p) => p.teks), ...(b.tabel ? [`[${T[b.tabel]?.no === "Gambar 1" ? "Gambar 1" : "Tabel " + T[b.tabel]?.no}]`] : []), ...b.sesudah.map((p) => p.teks),
    ]),
  ].join("\n");

  return (
    <div className="penyusunan">
      <div className="head">
        <div>
          <h1>Penyusunan BRS</h1>
          <div className="muted">Naskah dan tabel disusun otomatis dari data yang sudah diunggah, mengikuti format BRS Perkembangan Ekspor dan Impor.</div>
        </div>
      </div>

      <form className="card row" action="/penyusunan" style={{ marginBottom: 14 }}>
        <label>Bulan data
          <PeriodeSelect value={`${prm.tahun}-${prm.bulan}`} options={tersedia.map((t) => ({ v: `${t.tahun}-${t.bulan}`, label: `${BULAN[t.bulan - 1]} ${t.tahun}${t.E && t.I ? "" : t.E ? " (impor belum ada)" : " (ekspor belum ada)"}` }))} />
        </label>
        <input type="hidden" name="tahun" value={prm.tahun} />
        <input type="hidden" name="bulan" value={prm.bulan} />
        <label>Nomor BRS<input name="nomor" defaultValue={prm.nomor} style={{ width: 200 }} /></label>
        <label>Tanggal rilis<input type="date" name="tanggal" defaultValue={prm.tanggal} /></label>
        <label>Daftar 10 utama (tabel 1, 2, 4, 5)
          <select name="mode" defaultValue={prm.mode}>
            <option value="tetap">Tetap (sesuai Pengaturan)</option>
            <option value="otomatis">Otomatis (10 terbesar kumulatif)</option>
          </select>
        </label>
        <button type="submit">Susun ulang</button>
      </form>

      <div className="unduh card">
        <div>
          <strong>Unduh hasil</strong>
          <div className="muted">Naskah Word siap disalin ke InDesign. Tabel Excel berisi angka berformat BRS (teks), satu sheet per tabel, untuk mengganti angka tabel InDesign.</div>
        </div>
        <div className="row">
          <a className="btn" href={`/api/brs?${q}&jenis=docx`}>Unduh naskah Word (.docx)</a>
          <a className="btn" href={`/api/brs?${q}&jenis=xlsx`}>Unduh tabel InDesign (.xlsx)</a>
          <Salin teks={semuaTeks} label="Salin seluruh naskah" kecil={false} />
        </div>
      </div>

      {d.catatan.length > 0 && (
        <div className="notice" style={{ margin: "14px 0" }}>
          <strong>Catatan pemeriksaan</strong>
          <ul style={{ margin: "6px 0 0 18px", padding: 0 }}>{d.catatan.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </div>
      )}

      <article className="kertas">
        <div className="kop">BADAN PUSAT STATISTIK<br />PROVINSI SULAWESI TENGAH</div>
        <div className="muted" style={{ fontSize: 12 }}>BRS No. {meta.nomor}, {meta.tanggal}</div>
        <h2 className="judul">{naskah.judul}</h2>
        {naskah.sorotan.map((p) => <P key={p.id} p={p} poin />)}

        <h3 className="bag">A. Perkembangan Ekspor</h3>
        {naskah.poinEkspor.map((p) => <P key={p.id} p={p} poin />)}
        <P p={naskah.pengantar} />

        {naskah.bagian.map((b) => (
          <section key={b.id}>
            {b.id === "b4" && (
              <>
                <h3 className="bag">B. Perkembangan Impor</h3>
                {naskah.poinImpor.map((p) => <P key={p.id} p={p} poin />)}
              </>
            )}
            <h3 className="sub">{b.judul}</h3>
            {b.sebelum.map((p) => <P key={p.id} p={p} />)}
            {b.tabel === "g1" && <GrafikNeraca seri={d.seri} />}
            {b.tabel && T[b.tabel] && <TabelBrs t={T[b.tabel]} />}
            {b.sesudah.map((p) => <P key={p.id} p={p} />)}
          </section>
        ))}

        <h3 className="bag">Angka untuk Gambar 2 (Infografis)</h3>
        <div className="tbl-wrap" style={{ maxHeight: "none" }}>
          <table>
            <tbody>
              {naskah.infografis.map((x) => (
                <tr key={x.label}><td className="l">{x.label}</td><td className="l wrap"><strong>{x.nilai}</strong></td><td><Salin teks={x.nilai} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}

"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { keBaris, LABEL_KUNCI, parseDbf, tebakPemetaan, WAJIB, type BarisRingkas, type DbfResult, type Kunci } from "@/lib/dbf";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
type Cek = { existing: { n: number; v: number }[]; unknown: { pelabuhan: string[]; hs8: string[]; negara: string[] }; pelabuhan: Record<string, string>; negara: Record<string, string> };

async function api(body: unknown) {
  const res = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({ error: `Server menjawab ${res.status}` }));
  if (!res.ok) throw new Error(j.error || "Gagal");
  return j;
}

export default function Uploader({ awal }: { awal: "E" | "I" }) {
  const router = useRouter();
  const [arus, setArus] = useState<"E" | "I">(awal);
  const [file, setFile] = useState<File | null>(null);
  const [dbf, setDbf] = useState<DbfResult | null>(null);
  const [map, setMap] = useState<Record<Kunci, string | null> | null>(null);
  const [hanyaSulteng, setHanyaSulteng] = useState(true);
  const [cek, setCek] = useState<Cek | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  const [over, setOver] = useState(false);

  const kurang = map ? WAJIB.filter((k) => !map[k]) : [];
  const semua = useMemo(() => (dbf && map && !kurang.length ? keBaris(dbf, map) : []), [dbf, map, kurang.length]);
  // Penyaring: ekspor = provinsi asal barang 72 (bila kolomnya ada); impor = pelabuhan bongkar di Sulteng (72xxx)
  const luar = useMemo(() => semua.filter((r) => (arus === "E" ? r[7] != null && !String(r[7]).startsWith("72") : !r[2].startsWith("72"))).length, [semua, arus]);
  const rows: BarisRingkas[] = useMemo(() => (hanyaSulteng && luar ? semua.filter((r) => (arus === "E" ? r[7] == null || String(r[7]).startsWith("72") : r[2].startsWith("72"))) : semua), [semua, hanyaSulteng, luar, arus]);
  const periods = useMemo(() => {
    const m = new Map<string, { tahun: number; bulan: number; rows: number; nilai: number; berat: number }>();
    for (const r of rows) {
      const k = `${r[0]}-${r[1]}`;
      const p = m.get(k) ?? { tahun: r[0], bulan: r[1], rows: 0, nilai: 0, berat: 0 };
      p.rows++; p.nilai += r[6]; p.berat += r[5];
      m.set(k, p);
    }
    return [...m.values()].sort((a, b) => a.tahun - b.tahun || a.bulan - b.bulan);
  }, [rows]);

  async function periksa(rs: BarisRingkas[], ps: typeof periods, a: "E" | "I") {
    if (!rs.length) { setCek(null); return; }
    const uniq = (i: number) => [...new Set(rs.map((r) => String(r[i])))];
    setBusy("Memeriksa master & data lama…");
    try {
      setCek(await api({ action: "cek", arus: a, periods: ps.map((p) => ({ tahun: p.tahun, bulan: p.bulan })), codes: { pelabuhan: uniq(2), hs8: uniq(3), negara: uniq(4) } }));
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }

  async function pick(f: File | null) {
    setErr(""); setDone(""); setCek(null); setDbf(null); setMap(null); setFile(f);
    if (!f) return;
    if (!/\.dbf$/i.test(f.name)) { setErr("File harus berekstensi .DBF"); return; }
    setBusy("Membaca DBF…");
    try {
      const d = parseDbf(new Uint8Array(await f.arrayBuffer()));
      setDbf(d);
      setMap(tebakPemetaan(arus, d.fields));
    } catch (e) { setErr("Gagal membaca DBF: " + (e as Error).message); } finally { setBusy(""); }
  }

  // periksa ulang setiap kali baris / periode berubah
  const sig = `${arus}|${rows.length}|${periods.map((p) => p.tahun * 100 + p.bulan).join(",")}`;
  useEffect(() => {
    if (rows.length) void periksa(rows, periods, arus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  async function simpan() {
    if (!file || !rows.length) return;
    setErr("");
    try {
      setBusy("Menyiapkan…");
      const m = await api({ action: "mulai", arus, namaFile: file.name, periods: periods.map((p) => ({ tahun: p.tahun, bulan: p.bulan })) });
      const step = 4000;
      for (let i = 0; i < rows.length; i += step) {
        setBusy(`Menyimpan ${nf.format(Math.min(i + step, rows.length))} dari ${nf.format(rows.length)} baris…`);
        await api({ action: "isi", arus, uploadId: m.uploadId, rows: rows.slice(i, i + step) });
      }
      await api({ action: "selesai", arus, uploadId: m.uploadId });
      setDone(`Tersimpan ${nf.format(rows.length)} baris ${arus === "E" ? "ekspor" : "impor"} (${periods.map((p) => `${BULAN[p.bulan - 1]} ${p.tahun}`).join(", ")})${m.deleted ? `, menggantikan ${nf.format(m.deleted)} baris lama` : ""}. Penyusunan BRS, dasbor, dan pivot langsung memakai data ini.`);
      setDbf(null); setFile(null); setCek(null); setMap(null);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message + " — data periode ini mungkin baru tersimpan sebagian; unggah ulang file yang sama untuk menggantinya.");
    } finally { setBusy(""); }
  }

  const unk = cek ? cek.unknown.pelabuhan.length + cek.unknown.hs8.length + cek.unknown.negara.length : 0;
  const replacing = cek?.existing.some((e) => e.n > 0);

  return (
    <div>
      <div className="row" style={{ marginBottom: 12 }}>
        <div className="seg">
          {(["E", "I"] as const).map((a) => (
            <label key={a} className={arus === a ? "on" : ""}>
              <input type="radio" name="arus" checked={arus === a} onChange={() => { setArus(a); if (dbf) setMap(tebakPemetaan(a, dbf.fields)); setCek(null); }} style={{ display: "none" }} />
              {a === "E" ? "Ekspor" : "Impor"}
            </label>
          ))}
        </div>
        <span className="muted">Pilih jenis data dulu, lalu pilih file DBF {arus === "E" ? "ekspor" : "impor"}.</span>
      </div>
      <div className={`drop ${over ? "over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0] ?? null); }}>
        <p>Seret file .DBF {arus === "E" ? "ekspor" : "impor"} ke sini, atau</p>
        <input type="file" accept=".dbf,.DBF" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
        {busy && <p className="muted">{busy}</p>}
      </div>
      {err && <p className="error">{err}</p>}
      {done && <p className="success">{done}</p>}

      {dbf && map && (
        <div className="card" style={{ marginTop: 14 }}>
          <h2 style={{ marginTop: 0 }}>{file?.name} · {arus === "E" ? "Ekspor" : "Impor"} · {nf.format(dbf.records.length)} baris</h2>
          <details open={kurang.length > 0}>
            <summary>Pemetaan kolom DBF {kurang.length ? <span className="badge warn">{kurang.length} kolom wajib belum dipilih</span> : <span className="badge">otomatis terdeteksi</span>}</summary>
            <div className="pivot-grid" style={{ marginTop: 8 }}>
              {(Object.keys(LABEL_KUNCI) as Kunci[]).filter((k) => arus === "E" || k !== "provorigin").map((k) => (
                <label key={k}>{LABEL_KUNCI[k]}{WAJIB.includes(k) ? " *" : ""}
                  <select value={map[k] ?? ""} onChange={(e) => { setMap({ ...map, [k]: e.target.value || null }); }}>
                    <option value="">— tidak ada —</option>
                    {dbf.fields.map((f) => <option key={f.name} value={f.name}>{f.name}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </details>

          {!kurang.length && (
            <>
              {luar > 0 && (
                <label className="check" style={{ marginTop: 10 }}>
                  <input type="checkbox" checked={hanyaSulteng} onChange={(e) => { setHanyaSulteng(e.target.checked); }} />
                  {arus === "E"
                    ? `Hanya simpan barang asal Sulawesi Tengah (provinsi asal 72). ${nf.format(luar)} baris berasal dari provinsi lain.`
                    : `Hanya simpan impor lewat pelabuhan di Sulawesi Tengah (kode 72…). ${nf.format(luar)} baris lewat pelabuhan provinsi lain.`}
                </label>
              )}
              <table style={{ width: "auto", marginTop: 10 }}>
                <thead><tr><th className="l">Periode</th><th>Baris</th><th>Nilai (juta US$)</th><th>Berat (ribu ton)</th><th className="l">Status</th></tr></thead>
                <tbody>
                  {periods.map((p, i) => (
                    <tr key={`${p.tahun}-${p.bulan}`}>
                      <td className="l">{BULAN[p.bulan - 1]} {p.tahun}</td><td>{nf.format(p.rows)}</td><td>{nf.format(p.nilai / 1e6)}</td><td>{nf.format(p.berat / 1e6)}</td>
                      <td className="l">{cek?.existing[i]?.n ? <span className="badge warn">Sudah ada {nf.format(cek.existing[i].n)} baris (US${nf.format(cek.existing[i].v / 1e6)} juta), akan diganti</span> : <span className="badge">Periode baru</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {unk > 0 && cek && (
                <p className="notice">
                  Kode yang tidak ada di master (nama akan kosong di tabel BRS sampai master dilengkapi):
                  {cek.unknown.pelabuhan.length > 0 && <> pelabuhan {cek.unknown.pelabuhan.join(", ")};</>}
                  {cek.unknown.hs8.length > 0 && <> HS {cek.unknown.hs8.slice(0, 30).join(", ")}{cek.unknown.hs8.length > 30 ? ` dan ${cek.unknown.hs8.length - 30} lainnya` : ""};</>}
                  {cek.unknown.negara.length > 0 && <> negara {cek.unknown.negara.join(", ")}</>}
                </p>
              )}
              <div className="row" style={{ margin: "12px 0" }}>
                <button onClick={simpan} disabled={!!busy || !rows.length}>{replacing ? "Ganti data periode ini & proses" : "Proses & simpan"}</button>
                <button className="secondary" onClick={() => { setDbf(null); setFile(null); setCek(null); }} disabled={!!busy}>Batal</button>
              </div>
              <div className="tbl-wrap" style={{ maxHeight: 360 }}>
                <table>
                  <thead><tr><th>Tahun</th><th>Bulan</th><th className="l">Pelabuhan</th><th className="l">HS8</th><th className="l">Negara</th><th>Berat (kg)</th><th>Nilai (US$)</th>{arus === "E" && <><th className="l">Prov. asal</th><th className="l">Kab/kota asal</th></>}</tr></thead>
                  <tbody>
                    {rows.slice(0, 200).map((r, i) => (
                      <tr key={i}>
                        <td>{r[0]}</td><td>{r[1]}</td>
                        <td className="l">{r[2]} {cek?.pelabuhan[r[2]] ?? ""}</td>
                        <td className="l">{r[3]}</td>
                        <td className="l">{r[4]} {cek?.negara[r[4]] ?? ""}</td>
                        <td>{nf.format(r[5])}</td><td>{nf.format(r[6])}</td>
                        {arus === "E" && <><td className="l">{r[7]}</td><td className="l">{r[8]}</td></>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rows.length > 200 && <p className="muted">Pratinjau 200 baris pertama dari {nf.format(rows.length)}.</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

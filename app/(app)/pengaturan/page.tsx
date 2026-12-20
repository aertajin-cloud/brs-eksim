import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const LISTS = [
  { key: "E_hs2", label: "Tabel 1 · Ekspor menurut golongan barang (kode HS2)", arus: "E", dim: "hs2" },
  { key: "E_negara", label: "Tabel 2 · Ekspor menurut negara tujuan (kode negara)", arus: "E", dim: "negara" },
  { key: "I_hs2", label: "Tabel 4 · Impor menurut golongan barang (kode HS2)", arus: "I", dim: "hs2" },
  { key: "I_negara", label: "Tabel 5 · Impor menurut negara asal (kode negara)", arus: "I", dim: "negara" },
] as const;

const kodeDari = (s: string) => s.split(/\r?\n/).map((l) => l.trim().split(/\s+/)[0]).filter((x) => /^\d+$/.test(x ?? ""));

async function simpanDaftar(fd: FormData) {
  "use server";
  await requireAdmin();
  const th = Number(fd.get("tahun"));
  for (const l of LISTS) {
    const codes = kodeDari(String(fd.get(l.key) ?? "")).map((c) => (l.dim === "hs2" ? c.padStart(2, "0") : c));
    const key = `daftar_${th}_${l.key}`;
    if (codes.length) await db()`insert into brs_eksim.settings (key, value) values (${key}, ${JSON.stringify(codes)}) on conflict (key) do update set value = excluded.value`;
    else await db()`delete from brs_eksim.settings where key = ${key}`;
  }
  revalidatePath("/pengaturan");
  redirect(`/pengaturan?tahun=${th}&ok=1`);
}

async function isiOtomatis(fd: FormData) {
  "use server";
  await requireAdmin();
  const th = Number(fd.get("tahun"));
  const dasar = String(fd.get("dasar"));
  const [y, m] = dasar === "lalu" ? [th - 1, 12] : [th, 12];
  for (const l of LISTS) {
    const col = l.dim === "hs2" ? db()`left(hs8, 2)` : db()`negara`;
    const rows = await db()`select ${col} as k from brs_eksim.entri where arus = ${l.arus} and tahun = ${y} and bulan <= ${m} group by 1 order by sum(nilai) desc limit 10`;
    if (rows.length) await db()`insert into brs_eksim.settings (key, value) values (${`daftar_${th}_${l.key}`}, ${JSON.stringify(rows.map((r) => r.k))}) on conflict (key) do update set value = excluded.value`;
  }
  revalidatePath("/pengaturan");
  redirect(`/pengaturan?tahun=${th}&ok=1`);
}

async function simpanPelabuhan(fd: FormData) {
  "use server";
  await requireAdmin();
  for (const a of ["E", "I"]) {
    const names = String(fd.get(`pel_${a}`) ?? "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    await db()`insert into brs_eksim.settings (key, value) values (${`pel_${a}`}, ${JSON.stringify(names)}) on conflict (key) do update set value = excluded.value`;
  }
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("nb_")) await db()`update brs_eksim.m_pelabuhan set nama_brs = ${String(v).trim() || null} where kode_num = ${k.slice(3)}`;
  }
  revalidatePath("/pengaturan");
  redirect(`/pengaturan?ok=1#pelabuhan`);
}

async function simpanNegara(fd: FormData) {
  "use server";
  await requireAdmin();
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("ng_")) await db()`update brs_eksim.m_negara set nama_id = ${String(v).trim() || null} where kode_num = ${k.slice(3)}`;
  }
  revalidatePath("/pengaturan");
  redirect(`/pengaturan?ok=1#negara`);
}

export default async function Pengaturan({ searchParams }: { searchParams: Promise<{ tahun?: string; ok?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const sql = db();
  const [{ max }] = await sql`select max(tahun) as max from brs_eksim.entri`;
  const th = Number(sp.tahun) || max || new Date().getFullYear();
  const [set, hsn, ngn, pel, ngData] = await Promise.all([
    sql`select key, value from brs_eksim.settings`,
    sql`select hs2, nama from brs_eksim.m_hs_indonesia`,
    sql`select kode_num, nama, nama_id from brs_eksim.m_negara`,
    sql`select kode_num, nama, nama_brs from brs_eksim.m_pelabuhan where kode_prop = '72' order by kode_num`,
    sql`select negara, sum(nilai)::float8 as v from brs_eksim.entri group by 1 order by 2 desc limit 80`,
  ]);
  const S = new Map(set.map((r) => [r.key as string, r.value as string]));
  const hsN = new Map(hsn.map((r) => [r.hs2, r.nama])), ngN = new Map(ngn.map((r) => [r.kode_num, r.nama_id || r.nama]));
  const ngAll = new Map(ngn.map((r) => [r.kode_num, r]));
  const listText = (k: string, dim: string) => {
    try {
      const a: string[] = JSON.parse(S.get(`daftar_${th}_${k}`) ?? "[]");
      return a.map((c) => `${c}  ${dim === "hs2" ? hsN.get(c) ?? "" : ngN.get(c) ?? ""}`).join("\n");
    } catch { return ""; }
  };
  const pelText = (a: string) => { try { return (JSON.parse(S.get(`pel_${a}`) ?? "[]") as string[]).join("\n"); } catch { return ""; } };
  const years = Array.from({ length: 5 }, (_, i) => (max || th) + 1 - i);

  return (
    <div>
      <h1>Pengaturan BRS</h1>
      {sp.ok && <p className="success">Tersimpan.</p>}

      <h2>Daftar 10 utama (tetap) untuk BRS tahun {th}</h2>
      <p className="muted">BRS rilis memakai daftar 10 golongan barang dan 10 negara yang tetap sepanjang tahun, bukan diurutkan ulang setiap bulan. Tulis satu kode per baris sesuai urutan di tabel (nama di belakang kode diabaikan). Kosongkan untuk memakai mode otomatis (10 terbesar kumulatif).</p>
      <form className="row" action="/pengaturan" style={{ marginBottom: 10 }}>
        <label>Tahun BRS<select name="tahun" defaultValue={th}>{years.map((y) => <option key={y}>{y}</option>)}</select></label>
        <button className="secondary">Tampilkan</button>
      </form>
      <form action={simpanDaftar} className="card">
        <input type="hidden" name="tahun" value={th} />
        <div className="grid2">
          {LISTS.map((l) => (
            <label key={l.key}>{l.label}<textarea name={l.key} rows={11} defaultValue={listText(l.key, l.dim)} /></label>
          ))}
        </div>
        <button type="submit">Simpan daftar {th}</button>
      </form>
      <form action={isiOtomatis} className="row" style={{ marginTop: 8 }}>
        <input type="hidden" name="tahun" value={th} />
        <label>Isi ulang keempat daftar dari 10 terbesar
          <select name="dasar"><option value="lalu">setahun penuh {th - 1}</option><option value="ini">tahun {th} (data yang ada)</option></select>
        </label>
        <button className="secondary">Isi otomatis</button>
      </form>

      <h2 id="pelabuhan">Pelabuhan di Tabel 3 dan Tabel 6</h2>
      <form action={simpanPelabuhan} className="card">
        <div className="grid2">
          <label>Urutan pelabuhan Tabel 3 (ekspor), satu nama per baris<textarea name="pel_E" rows={8} defaultValue={pelText("E")} /></label>
          <label>Urutan pelabuhan Tabel 6 (impor), satu nama per baris<textarea name="pel_I" rows={8} defaultValue={pelText("I")} /></label>
        </div>
        <p className="muted">Pelabuhan Sulawesi Tengah yang punya nilai tetapi tidak ada di daftar tetap ditambahkan otomatis di akhir tabel. Kode dengan nama BRS yang sama digabung (misalnya Kolonodale 72005 + 72871, Pantoloan 72877 + 72878).</p>
        <div className="tbl-wrap" style={{ maxHeight: 340 }}>
          <table>
            <thead><tr><th className="l">Kode</th><th className="l">Nama master</th><th className="l">Nama di tabel BRS</th></tr></thead>
            <tbody>{pel.map((p) => <tr key={p.kode_num}><td className="l">{p.kode_num}</td><td className="l">{p.nama}</td><td className="l"><input name={`nb_${p.kode_num}`} defaultValue={p.nama_brs ?? ""} /></td></tr>)}</tbody>
          </table>
        </div>
        <button type="submit" style={{ marginTop: 10 }}>Simpan pelabuhan</button>
      </form>

      <h2 id="negara">Nama negara di naskah</h2>
      <form action={simpanNegara} className="card">
        <p className="muted" style={{ marginTop: 0 }}>80 negara dengan nilai terbesar di data. Nama ini dipakai di tabel dan naskah (misalnya CHINA → Tiongkok).</p>
        <div className="tbl-wrap" style={{ maxHeight: 380 }}>
          <table>
            <thead><tr><th className="l">Kode</th><th className="l">Nama master</th><th className="l">Nama Bahasa Indonesia</th></tr></thead>
            <tbody>{ngData.map((r) => { const n = ngAll.get(r.negara); return <tr key={r.negara}><td className="l">{r.negara}</td><td className="l">{n?.nama ?? "(tidak ada di master)"}</td><td className="l">{n ? <input name={`ng_${r.negara}`} defaultValue={n.nama_id ?? ""} /> : "–"}</td></tr>; })}</tbody>
          </table>
        </div>
        <button type="submit" style={{ marginTop: 10 }}>Simpan nama negara</button>
      </form>
    </div>
  );
}

import "server-only";
import { hitungBrs, periodeTersedia } from "./brs";
import { BULAN, roman, tanggalPanjang } from "./format";
import { susunNaskah } from "./naskah";
import { semuaTabel, tabelGambar1 } from "./tabel";

export type BrsParams = { tahun: number; bulan: number; nomor: string; tanggal: string; mode: "tetap" | "otomatis" };

/** Membaca parameter penyusunan; default = bulan terakhir yang datanya ada untuk ekspor dan impor. */
export async function bacaParams(sp: Record<string, string | string[] | undefined>): Promise<{ prm: BrsParams; tersedia: { tahun: number; bulan: number; E: boolean; I: boolean }[] }> {
  const one = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[])[0] : (sp[k] as string | undefined));
  const per = await periodeTersedia();
  const m = new Map<string, { tahun: number; bulan: number; E: boolean; I: boolean }>();
  for (const r of per) {
    const k = `${r.tahun}-${r.bulan}`;
    const x = m.get(k) ?? { tahun: r.tahun, bulan: r.bulan, E: false, I: false };
    x[r.arus] = true;
    m.set(k, x);
  }
  const tersedia = [...m.values()].sort((a, b) => b.tahun - a.tahun || b.bulan - a.bulan);
  const lengkap = tersedia.find((x) => x.E && x.I) ?? tersedia[0];
  let tahun = Number(one("tahun")), bulan = Number(one("bulan"));
  if (!(tahun >= 2000) && one("periode")) [tahun, bulan] = one("periode")!.split("-").map(Number);
  if (!(tahun >= 2000 && bulan >= 1 && bulan <= 12)) { tahun = lengkap?.tahun ?? new Date().getFullYear(); bulan = lengkap?.bulan ?? 1; }
  // rilis biasanya awal bulan ke-2 setelah bulan data
  const rIdx = tahun * 12 + (bulan - 1) + 2;
  const rY = Math.floor(rIdx / 12), rM = (rIdx % 12) + 1;
  const tanggal = one("tanggal") || `${rY}-${String(rM).padStart(2, "0")}-01`;
  const tY = Number(tanggal.slice(0, 4)) || rY;
  const tM = Number(tanggal.slice(5, 7)) || rM;
  const nomor = one("nomor") || `.../${String(tM).padStart(2, "0")}/72/Th. ${roman(tY - 1997)}`;
  return { prm: { tahun, bulan, nomor, tanggal, mode: one("mode") === "otomatis" ? "otomatis" : "tetap" }, tersedia };
}

export async function siapkanBrs(prm: BrsParams) {
  const d = await hitungBrs(prm.tahun, prm.bulan, { mode: prm.mode });
  const naskah = susunNaskah(d);
  const tabel = [...semuaTabel(d), tabelGambar1(d)];
  const meta = { nomor: prm.nomor, tanggal: tanggalPanjang(prm.tanggal) };
  return { d, naskah, tabel, meta, namaFile: `BRS Eksim Sulteng ${BULAN[prm.bulan - 1]} ${prm.tahun}` };
}

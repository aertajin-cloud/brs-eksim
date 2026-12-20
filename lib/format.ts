export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** Singkatan bulan seperti pada Gambar 1 BRS (Agst'25, Sept'25, ...). */
export const BLN_BRS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agst", "Sept", "Okt", "Nov", "Des"];

const nf0 = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function n0(v: number | null | undefined) {
  if (v == null || !isFinite(v)) return "–";
  return nf0.format(v);
}
export function n2(v: number | null | undefined) {
  if (v == null || !isFinite(v)) return "–";
  return nf2.format(Math.abs(v) < 0.005 ? 0 : v);
}
export function pct(v: number | null | undefined) {
  if (v == null || !isFinite(v)) return "–";
  return (v > 0 ? "+" : "") + nf2.format(v) + "%";
}

/** Angka sel tabel BRS: 2 desimal format Indonesia, nol persis ditulis "-". */
export function sel(v: number | null | undefined): string {
  if (v == null || !isFinite(v) || v === 0) return "-";
  const r = Math.round(v * 100) / 100;
  if (r === 0) return v < 0 ? "-0,00" : "0,00";
  return nf2.format(r);
}

/** Angka di naskah: 2 desimal format Indonesia (tanpa tanda). */
export const angka = (v: number) => nf2.format(Math.round(Math.abs(v) * 100) / 100);
export const usd = (v: number) => `US$${angka(v)} juta`;

export function roman(n: number): string {
  const m: [number, string][] = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let s = "";
  for (const [v, r] of m) while (n >= v) { s += r; n -= v; }
  return s;
}

export function tanggalPanjang(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

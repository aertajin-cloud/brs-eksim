// Pembaca file dBase (.DBF) — dipakai di peramban (tanpa batas ukuran unggah server).
export type DbfField = { name: string; type: string; length: number; decimals: number };
export type DbfResult = { fields: DbfField[]; records: string[][] };

export function parseDbf(buf: Uint8Array): DbfResult {
  if (buf.length < 33) throw new Error("File terlalu kecil untuk DBF.");
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const nRec = dv.getUint32(4, true);
  const headerLen = dv.getUint16(8, true);
  const recLen = dv.getUint16(10, true);
  if (headerLen < 33 || recLen < 1 || headerLen > buf.length) throw new Error("Header DBF tidak valid.");
  const dec = new TextDecoder("latin1");
  const fields: DbfField[] = [];
  for (let off = 32; off + 32 <= headerLen && buf[off] !== 0x0d; off += 32) {
    const raw = buf.subarray(off, off + 11);
    const z = raw.indexOf(0);
    fields.push({
      name: dec.decode(z >= 0 ? raw.subarray(0, z) : raw).trim().toUpperCase(),
      type: String.fromCharCode(buf[off + 11]),
      length: buf[off + 16],
      decimals: buf[off + 17],
    });
  }
  if (!fields.length) throw new Error("DBF tidak memiliki kolom.");
  const records: string[][] = [];
  for (let i = 0; i < nRec; i++) {
    const start = headerLen + i * recLen;
    if (start + recLen > buf.length) break;
    if (buf[start] === 0x2a) continue; // baris terhapus
    let p = start + 1;
    const rec: string[] = new Array(fields.length);
    for (let j = 0; j < fields.length; j++) {
      const f = fields[j];
      rec[j] = dec.decode(buf.subarray(p, p + f.length)).trim();
      p += f.length;
    }
    records.push(rec);
  }
  return { fields, records };
}

export type Kunci = "tahun" | "bulan" | "pelabuhan" | "hs8" | "negara" | "berat" | "nilai" | "propasal" | "provorigin";
export const LABEL_KUNCI: Record<Kunci, string> = {
  tahun: "Tahun", bulan: "Bulan", pelabuhan: "Kode pelabuhan", hs8: "Kode HS 8 digit", negara: "Kode negara",
  berat: "Berat bersih (kg)", nilai: "Nilai (US$)", propasal: "Provinsi asal barang", provorigin: "Kab/kota asal barang",
};
export const WAJIB: Kunci[] = ["tahun", "bulan", "pelabuhan", "hs8", "negara", "berat", "nilai"];

const KANDIDAT: Record<"E" | "I", Record<Kunci, string[]>> = {
  E: {
    tahun: ["YEAR", "TAHUN", "THN"], bulan: ["MTH", "MONTH", "BULAN", "BLN"],
    pelabuhan: ["PODAL5", "PELABUHAN", "PORT", "KDPEL", "POL5", "POD5", "PORTCODE"],
    hs8: ["KODE_HS", "HS8", "HS", "HSCODE", "HS_CODE", "KDHS"],
    negara: ["NEWCTRYCOD", "NEGARA", "CTRYCOD", "CTRY", "KDNEG", "COUNTRY"],
    berat: ["NETTO", "BERAT", "NETWEIGHT", "NETWT", "NET"],
    nilai: ["FOB", "NILAI", "VALUE", "NILAI_FOB", "FOBUSD"],
    propasal: ["ORIG2", "PROPASAL", "PROVASAL"], provorigin: ["PROVORIG", "PROVORIGIN", "ORIG4"],
  },
  I: {
    tahun: ["YEAR", "TAHUN", "THN"], bulan: ["MTH", "MONTH", "BULAN", "BLN"],
    pelabuhan: ["PODAL5", "PELABUHAN", "PORT", "KDPEL", "POD5", "POL5", "PORTCODE"],
    hs8: ["KODE_HS", "HS8", "HS", "HSCODE", "HS_CODE", "KDHS"],
    negara: ["NEWCTRYCOD", "NEGARA", "CTRYCOD", "CTRY", "KDNEG", "COUNTRY", "ORIGCTRY"],
    berat: ["NETTO", "BERAT", "NETWEIGHT", "NETWT", "NET"],
    nilai: ["NILAI", "CIF", "FOB", "VALUE", "CIFUSD", "NILAI_CIF"],
    propasal: ["DEST2", "PROPTUJ", "PROPASAL"], provorigin: [],
  },
};

export function tebakPemetaan(arus: "E" | "I", fields: DbfField[]): Record<Kunci, string | null> {
  const names = new Set(fields.map((f) => f.name));
  const out = {} as Record<Kunci, string | null>;
  for (const [k, c] of Object.entries(KANDIDAT[arus]) as [Kunci, string[]][]) out[k] = c.find((x) => names.has(x)) ?? null;
  return out;
}

/** Baris ringkas yang dikirim ke server: [tahun, bulan, pelabuhan, hs8, negara, berat, nilai, propasal, provorigin] */
export type BarisRingkas = [number, number, string, string, string, number, number, string | null, string | null];

export function keBaris(d: DbfResult, map: Record<Kunci, string | null>): BarisRingkas[] {
  const idx = (k: Kunci) => (map[k] ? d.fields.findIndex((f) => f.name === map[k]) : -1);
  const I = Object.fromEntries((Object.keys(map) as Kunci[]).map((k) => [k, idx(k)])) as Record<Kunci, number>;
  const num = (s: string | undefined) => { const v = parseFloat((s || "0").replace(",", ".")); return isFinite(v) ? v : 0; };
  const out: BarisRingkas[] = [];
  for (const r of d.records) {
    const tahun = parseInt(r[I.tahun], 10), bulan = parseInt(r[I.bulan], 10);
    if (!(tahun > 1990 && bulan >= 1 && bulan <= 12)) continue;
    out.push([
      tahun, bulan, (r[I.pelabuhan] ?? "").trim(), (r[I.hs8] ?? "").replace(/\D/g, "").padStart(8, "0"), (r[I.negara] ?? "").trim(),
      num(r[I.berat]), num(r[I.nilai]),
      I.propasal >= 0 ? r[I.propasal] || null : null, I.provorigin >= 0 ? r[I.provorigin] || null : null,
    ]);
  }
  return out;
}

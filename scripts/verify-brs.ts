// Memeriksa hasil hitungan aplikasi terhadap angka BRS Agustus 2026 yang sudah rilis.
// Jalankan: DATABASE_URL=... npm run verify   (database harus sudah disiapkan + data historis LK)
import { hitungBrs } from "../lib/brs";
import { semuaTabel } from "../lib/tabel";
import { susunNaskah } from "../lib/naskah";
import { setupDatabase } from "../lib/seed";

// Angka dari PDF BRS No. 62/10/72/Th. XXIX (Agustus 2026)
const EXPECT: Record<string, Record<string, string[]>> = {
  t1: {
    "Besi dan Baja": ["1.110,27", "1.163,76", "1.164,18", "8.788,74", "9.119,64", "0,42", "53,91", "330,90", "53,02"],
    "Nikel": ["368,06", "366,54", "564,68", "2.112,55", "3.578,74", "198,14", "196,62", "1.466,19", "20,80"],
    "Bijih, Kerak, dan Abu logam": ["0,92", "0,92", "0,48", "6,33", "7,40", "-0,44", "-0,44", "1,07", "0,04"],
    "Total 10 Golongan Barang": ["1.933,03", "2.079,80", "2.413,44", "13.934,31", "17.167,64", "333,64", "480,41", "3.233,33", "99,80"],
    "Golongan Barang Lainnya": ["5,33", "5,57", "4,06", "24,53", "33,73", "-1,51", "-1,27", "9,20", "0,20"],
    "Total Ekspor": ["1.938,36", "2.085,37", "2.417,50", "13.958,84", "17.201,37", "332,13", "479,14", "3.242,53", "100,00"],
  },
  t2: {
    "Tiongkok": ["995,64", "841,34", "1.195,96", "6.220,43", "7.958,41", "354,62", "200,32", "1.737,98", "46,27"],
    "Belgia": ["17,00", "8,33", "-", "128,39", "197,44", "-8,33", "-17,00", "69,05", "1,15"],
    "Total 10 Negara/Wilayah/Entitas Tujuan Utama": ["1.726,44", "1.866,31", "2.162,02", "12.480,65", "15.494,51", "295,71", "435,58", "3.013,86", "90,08"],
  },
  t3: {
    "Melalui Sulawesi Tengah": ["1.990,13", "2.368,91", "16.140,85", "17.869,65", "2.051,70", "2.378,17", "13.461,83", "16.825,99"],
    "Bahodopi": ["1.730,86", "1.934,87", "12.515,66", "14.888,72", "1.746,16", "1.832,30", "10.166,30", "13.451,63"],
    "Kolonodale": ["21,83", "98,64", "922,46", "598,64", "57,78", "215,27", "1.205,19", "1.190,77"],
    "Pantoloan": ["3,00", "2,01", "44,60", "42,32", "5,03", "3,23", "17,17", "48,69"],
    "Melalui Provinsi Lain": ["6,02", "7,81", "155,15", "74,51", "33,67", "39,33", "497,01", "375,38"],
    "Total Ekspor": ["1.996,15", "2.376,72", "16.296,00", "17.944,16", "2.085,37", "2.417,50", "13.958,84", "17.201,37"],
  },
  t4: {
    "Bahan bakar mineral": ["176,82", "341,73", "354,24", "1.701,16", "2.528,65", "12,51", "177,42", "827,49", "27,14"],
    "Kendaraan dan Bagiannya": ["11,88", "6,82", "13,05", "141,56", "138,34", "6,23", "1,17", "-3,22", "1,48"],
    "Total Impor": ["805,92", "1.426,91", "1.316,23", "7.279,84", "9.318,07", "-110,68", "510,31", "2.038,23", "100,00"],
  },
  t5: {
    "Tiongkok": ["376,53", "360,33", "429,49", "3.611,93", "3.169,87", "69,16", "52,96", "-442,06", "34,02"],
    "Afrika Selatan": ["140,88", "202,34", "42,88", "635,00", "727,84", "-159,46", "-98,00", "92,84", "7,81"],
    "Total 10 Negara/Wilayah/Entitas Asal Utama": ["751,05", "1.082,03", "1.037,93", "6.483,32", "7.866,57", "-44,10", "286,88", "1.383,25", "84,42"],
  },
  t6: {
    "Morowali": ["5.389,63", "4.006,68", "23.894,61", "33.378,77", "1.423,12", "1.301,60", "7.085,93", "9.086,96"],
    "Pantoloan": ["0,02", "0,11", "4,00", "5,89", "0,04", "0,29", "3,30", "7,35"],
    "Total Impor": ["5.394,64", "4.012,25", "24.856,09", "34.524,32", "1.426,91", "1.316,23", "7.279,84", "9.318,07"],
  },
};

async function main() {
  if (process.argv.includes("--setup")) await setupDatabase({ importHistory: true });
  const d = await hitungBrs(2026, 8);
  const tabs = semuaTabel(d);
  let ok = 0, bad = 0;
  for (const t of tabs) {
    const exp = EXPECT[t.id] ?? {};
    for (const [label, vals] of Object.entries(exp)) {
      const r = t.rows.find((x) => x.label === label);
      if (!r) { console.log(`✗ ${t.id} baris "${label}" tidak ada`); bad++; continue; }
      vals.forEach((v, i) => {
        if (r.teks[i] === v) ok++;
        else { bad++; console.log(`✗ ${t.id} ${label} kol ${i + 2}: aplikasi ${r.teks[i]} | BRS ${v}`); }
      });
    }
  }
  console.log(`\nCocok ${ok} sel, berbeda ${bad} sel.`);
  if (process.argv.includes("--naskah")) {
    const n = susunNaskah(d);
    for (const s of [...n.sorotan, ...n.poinEkspor, ...n.poinImpor]) console.log("•", s.teks);
    for (const b of n.bagian) { console.log("\n" + b.judul); for (const x of [...b.sebelum, ...b.sesudah]) console.log(x.teks); }
    console.log(d.catatan);
  }
  process.exit(0);
}
main();

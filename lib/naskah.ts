import type { Baris, BrsData } from "./brs";
import { angka, usd } from "./format";

export type Paragraf = { id: string; teks: string };
export type Bagian = { id: string; judul: string; sebelum: Paragraf[]; tabel?: string; sesudah: Paragraf[] };
export type Naskah = {
  judul: string;
  sorotan: Paragraf[];
  poinEkspor: Paragraf[];
  poinImpor: Paragraf[];
  pengantar: Paragraf;
  bagian: Bagian[];
  infografis: { label: string; nilai: string }[];
};

const J = 1; // nilai di BrsData sudah dalam juta US$ / ribu ton
const pc = (a: number, b: number) => (b ? (a / b) * 100 : 0);
const growth = (a: number, b: number) => (b ? (a / b - 1) * 100 : 0);
const arah = (d: number, naik = "peningkatan", turun = "penurunan") => (d >= 0 ? naik : turun);
const top = (xs: Baris[], f: (b: Baris) => number, n: number) => [...xs].sort((a, b) => f(b) - f(a)).slice(0, n);

export function susunNaskah(d: BrsData): Naskah {
  const p = d.p, B = p.bulanNama, Y = p.tahun, L = Y - 1;
  const E = d.total.E.v, I = d.total.I.v;
  const np = (E.cur - I.cur) / J, npL = (E.yoy - I.yoy) / J;
  const npCum = (E.cum - I.cum) / J, npCumL = (E.cumL - I.cumL) / J;
  const sd = (x: number) => (x >= 0 ? "Surplus" : "Defisit");
  const kum = p.bulan === 1 ? `Januari ${Y}` : `Januari–${B} ${Y}`;
  const kum2 = p.bulan === 1 ? `Januari ${Y}` : `Januari—${B} ${Y}`;

  const hsE = top(d.hs2.E.all, (b) => b.v.cur, 3);
  const hsI = top(d.hs2.I.all, (b) => b.v.cur, 3);
  const ngE = top(d.negara.E.all, (b) => b.v.cur, 5);
  const ngI = top(d.negara.I.all, (b) => b.v.cur, 5);
  const ngEc = top(d.negara.E.all, (b) => b.v.cum, 3);
  const ngIc = top(d.negara.I.all, (b) => b.v.cum, 3);
  const plE = top(d.pelabuhan.E.all, (b) => b.v.cur, 2);
  const plI = top(d.pelabuhan.I.all, (b) => b.v.cur, 2);
  const plIc = top(d.pelabuhan.I.all, (b) => b.v.cum, 1);
  const nm = (b: Baris | undefined) => b?.label ?? "–";
  const v = (b: Baris | undefined, k: "cur" | "cum" = "cur") => (b ? b.v[k] / J : 0);
  const w = (b: Baris | undefined, k: "cur" | "cum" = "cur") => (b?.w ? b.w[k] / J : 0);

  const sorotan: Paragraf[] = [
    { id: "s1", teks: `Total Ekspor ${B} ${Y} mencapai ${usd(E.cur / J)}, mengalami ${arah(E.cur - E.yoy)} sebesar ${usd((E.cur - E.yoy) / J)} dibandingkan dengan ${B} ${L}.` },
    { id: "s2", teks: `Total Impor ${B} ${Y} senilai ${usd(I.cur / J)}, mengalami ${arah(I.cur - I.yoy)} sebesar ${usd((I.cur - I.yoy) / J)} dibandingkan dengan ${B} ${L}.` },
    { id: "s3", teks: `Neraca Perdagangan ${B} ${Y} mengalami ${sd(np)} senilai ${usd(np)}.` },
  ];

  const poinEkspor: Paragraf[] = [
    { id: "e1", teks: `Selama ${B} ${Y} total ekspor senilai ${usd(E.cur / J)}, mengalami ${arah(E.cur - E.yoy)} sebesar ${usd((E.cur - E.yoy) / J)} jika dibandingkan dengan ${B} tahun ${L}.` },
    { id: "e2", teks: `Kontribusi terbesar ekspor berasal dari ${nm(hsE[0])} senilai ${usd(v(hsE[0]))} atau ${angka(pc(v(hsE[0]) * J, E.cur))} persen terhadap total nilai ekspor.` },
    { id: "e3", teks: `${nm(ngE[0])} merupakan tujuan utama ekspor senilai ${usd(v(ngE[0]))} atau ${angka(pc(v(ngE[0]) * J, E.cur))} persen dari nilai ekspor.` },
    { id: "e4", teks: `Pelabuhan ${nm(plE[0])} menjadi pelabuhan utama ekspor dengan nilai ${usd(v(plE[0]))} atau ${angka(pc(v(plE[0]) * J, E.cur))} persen dari total nilai ekspor.` },
    { id: "e5", teks: `Selama ${kum}, total nilai ekspor mencapai ${usd(E.cum / J)}, yang terdiri atas ekspor melalui Provinsi Sulawesi Tengah sebesar ${usd(d.pelabuhan.E.sulteng.v.cum / J)} dan melalui provinsi lain sebesar ${usd(d.pelabuhan.E.lain.v.cum / J)}.` },
  ];
  const poinImpor: Paragraf[] = [
    { id: "i1", teks: `Selama ${B} ${Y} total impor senilai ${usd(I.cur / J)} atau mengalami ${arah(I.cur - I.yoy)} ${usd((I.cur - I.yoy) / J)} terhadap ${B} tahun ${L}.` },
    { id: "i2", teks: `Kontribusi terbesar impor berasal dari ${nm(hsI[0])} senilai ${usd(v(hsI[0]))} atau ${angka(pc(v(hsI[0]) * J, I.cur))} persen dari total nilai impor.` },
    { id: "i3", teks: `${nm(ngI[0])} merupakan asal impor terbesar senilai ${usd(v(ngI[0]))} atau ${angka(pc(v(ngI[0]) * J, I.cur))} persen terhadap total impor.` },
    { id: "i4", teks: `Pelabuhan ${nm(plI[0])} berperan senilai ${usd(v(plI[0]))} atau ${angka(pc(v(plI[0]) * J, I.cur))} persen dari total nilai impor.` },
  ];

  const pengantar: Paragraf = {
    id: "pg",
    teks: "Perdagangan luar negeri Provinsi Sulawesi Tengah dilakukan melalui transaksi ekspor dan impor. Kompilasi data statistik diperoleh dari data sekunder berupa dokumen Pemberitahuan Ekspor Barang (PEB) dan Pemberitahuan Impor Barang (PIB) yang berasal dari Kantor Pengawasan dan Pelayanan Bea dan Cukai (KPPBC).",
  };

  // Perubahan kumulatif negara (c-to-c), dari semua negara
  const chg = (xs: Baris[]) => xs.map((b) => ({ b, d: (b.v.cum - b.v.cumL) / J }));
  const cE = chg(d.negara.E.all);
  const turunE = [...cE].sort((a, b) => a.d - b.d)[0];
  const naikE = [...cE].sort((a, b) => b.d - a.d)[0];
  const yI = d.negara.I.all.map((b) => ({ b, d: (b.v.cur - b.v.yoy) / J }));
  const naikI = [...yI].sort((a, b) => b.d - a.d)[0];

  const tabE = d.negara.E, tabI = d.negara.I;
  const lainE = pc(tabE.lainnya.v.cur, E.cur), lainI = pc(tabI.lainnya.v.cur, I.cur);
  const shSul = pc(d.pelabuhan.E.sulteng.v.cur, E.cur), shLain = pc(d.pelabuhan.E.lain.v.cur, E.cur);

  const bagian: Bagian[] = [
    {
      id: "b1", judul: "1. Ekspor menurut Komoditas", tabel: "t1",
      sebelum: [{ id: "b1p1", teks:
        `Pada ${B} ${Y}, ekspor Provinsi Sulawesi Tengah mencapai ${usd(E.cur / J)} atau mengalami ${arah(E.cur - E.yoy)} sebesar ${angka(growth(E.cur, E.yoy))} persen jika dibandingkan dengan ${B} ${L}. ` +
        `Terdapat tiga komoditas utama yang memberikan kontribusi utama pada kegiatan ekspor. ` +
        `${nm(hsE[0])} memiliki nilai ${usd(v(hsE[0]))} dan memiliki kontribusi sebesar ${angka(pc(v(hsE[0]) * J, E.cur))} persen terhadap nilai ekspor total. ` +
        `Pada posisi kedua, komoditas ${nm(hsE[1])} memiliki nilai ${usd(v(hsE[1]))} dan memberikan kontribusi sebesar ${angka(pc(v(hsE[1]) * J, E.cur))} persen. ` +
        `Komoditas ${nm(hsE[2])} memiliki nilai ${usd(v(hsE[2]))} dan menempati posisi ketiga dengan kontribusi terhadap nilai total sebesar ${angka(pc(v(hsE[2]) * J, E.cur))} persen. ` +
        `Secara kumulatif, nilai ekspor Provinsi Sulawesi Tengah telah mencapai ${usd(E.cum / J)}. ` +
        `Jika dibandingkan dengan nilai kumulatif hingga bulan yang sama pada tahun sebelumnya, posisi nilai ekspor mengalami ${arah(E.cum - E.cumL)} sebesar ${angka(growth(E.cum, E.cumL))} persen.` }],
      sesudah: [],
    },
    {
      id: "b2", judul: "2. Ekspor menurut Tujuan", tabel: "t2",
      sebelum: [{ id: "b2p1", teks:
        `${nm(ngE[0])} menjadi kontributor ekspor terbesar pada bulan ${B} ${Y} dengan nilai ekspor sebesar ${usd(v(ngE[0]))} dan berkontribusi pada total nilai ekspor sebesar ${angka(pc(v(ngE[0]) * J, E.cur))} persen. ` +
        `Kemudian, ${nm(ngE[1])} menjadi urutan kedua mitra ekspor utama menurut nilai yaitu sebesar ${usd(v(ngE[1]))} atau memiliki kontribusi sebesar ${angka(pc(v(ngE[1]) * J, E.cur))} persen. ` +
        `Pada posisi ketiga, ${nm(ngE[2])} menyumbang nilai ekspor sebesar ${angka(pc(v(ngE[2]) * J, E.cur))} persen dengan nilai yang diperoleh sebesar ${usd(v(ngE[2]))}. ` +
        `Sementara itu, nilai ekspor ke tujuan lainnya jika diakumulasikan bernilai ${angka(lainE)} persen.` }],
      sesudah: [
        { id: "b2p2", teks:
          `Hingga bulan ${B}, secara kumulatif, ekspor terbesar ditujukan ke ${nm(ngEc[0])} senilai ${usd(v(ngEc[0], "cum"))} yang memiliki kontribusi ${angka(pc(v(ngEc[0], "cum") * J, E.cum))} persen. ` +
          `Selanjutnya, ${nm(ngEc[1])} memiliki nilai ekspor senilai ${usd(v(ngEc[1], "cum"))} dan memiliki kontribusi sebesar ${angka(pc(v(ngEc[1], "cum") * J, E.cum))} persen. ` +
          `${nm(ngEc[2])} merupakan negara ketiga yang memiliki kontribusi sebesar ${angka(pc(v(ngEc[2], "cum") * J, E.cum))} persen dengan nilai kumulatif ekspor sampai dengan bulan ${B} adalah sebesar ${usd(v(ngEc[2], "cum"))}.` },
        { id: "b2p3", teks:
          (turunE && turunE.d < 0
            ? `Jika dibandingkan dengan periode kumulatif yang sama pada tahun ${L}, ${nm(turunE.b)} mengalami penurunan terbesar dari sisi nilai ekspor dengan penurunan ${usd(turunE.d)}. `
            : `Jika dibandingkan dengan periode kumulatif yang sama pada tahun ${L}, tidak ada negara tujuan yang mengalami penurunan nilai ekspor. `) +
          (naikE && naikE.d > 0 ? `Kemudian, peningkatan tertinggi terjadi pada ${nm(naikE.b)} dengan nilai peningkatan sebesar ${usd(naikE.d)}.` : "") },
      ],
    },
    {
      id: "b3", judul: "3. Ekspor menurut Pelabuhan/Bandara Muat", tabel: "t3",
      sebelum: [{ id: "b3p1", teks:
        `Pada kegiatan ekspor bulan ${B} ${Y} sekitar ${angka(shSul)} persen nilai ekspor berasal dari Pelabuhan di Provinsi Sulawesi Tengah. ` +
        `Pelabuhan ${nm(plE[0])} menjadi pelabuhan utama ekspor Sulawesi Tengah dengan nilai ekspor mencapai ${usd(v(plE[0]))}, atau berkontribusi sebesar ${angka(pc(v(plE[0]) * J, E.cur))} persen terhadap total nilai ekspor. ` +
        `Dari sisi volume muatan yang diangkut, pelabuhan ini telah melakukan pengangkutan sebesar ${angka(w(plE[0]))} ribu ton. ` +
        `Pada posisi kedua, pelabuhan ${nm(plE[1])} melakukan muat ekspor dengan nilai sebesar ${usd(v(plE[1]))} dengan volume muatan yang diangkut adalah sebesar ${angka(w(plE[1]))} ribu ton. ` +
        `Kemudian, sekitar ${angka(shLain)} persen nilai ekspor barang Provinsi Sulawesi Tengah dilakukan pada pelabuhan di provinsi lain.` }],
      sesudah: [{ id: "b3p2", teks:
        `Sampai dengan bulan ${B} nilai ekspor yang dilakukan pada pelabuhan di Provinsi Sulawesi Tengah adalah sebesar ${usd(d.pelabuhan.E.sulteng.v.cum / J)} serta telah melakukan muat barang ekspor dengan nilai volume sebesar ${angka(d.pelabuhan.E.sulteng.w!.cum / J)} ribu ton.` }],
    },
    {
      id: "b4", judul: "4. Impor menurut Komoditas", tabel: "t4",
      sebelum: [{ id: "b4p1", teks:
        `Pada ${B} ${Y}, impor Provinsi Sulawesi Tengah mengalami ${arah(I.cur - I.yoy, "kenaikan", "penurunan")} sebesar ${angka(growth(I.cur, I.yoy))} persen jika dibandingkan dengan ${B} ${L} dengan nilai mencapai ${usd(I.cur / J)}. ` +
        `Terdapat tiga komoditas utama yang memberikan kontribusi utama pada kegiatan impor. ` +
        `${nm(hsI[0])} memiliki nilai ${usd(v(hsI[0]))} dan memiliki kontribusi sebesar ${angka(pc(v(hsI[0]) * J, I.cur))} persen terhadap nilai impor total. ` +
        `Pada posisi kedua, komoditas ${nm(hsI[1])} memiliki nilai ${usd(v(hsI[1]))} dan memberikan kontribusi sebesar ${angka(pc(v(hsI[1]) * J, I.cur))} persen. ` +
        `Komoditas ${nm(hsI[2])} memiliki nilai ${usd(v(hsI[2]))} dan menempati posisi ketiga dengan kontribusi terhadap nilai total sebesar ${angka(pc(v(hsI[2]) * J, I.cur))} persen.` }],
      sesudah: [{ id: "b4p2", teks:
        `Secara kumulatif, nilai impor Provinsi Sulawesi Tengah telah mencapai ${usd(I.cum / J)}. Jika dibandingkan dengan nilai kumulatif hingga bulan yang sama pada tahun sebelumnya, posisi nilai impor mengalami ${arah(I.cum - I.cumL)} sebesar ${angka(growth(I.cum, I.cumL))} persen.` }],
    },
    {
      id: "b5", judul: "5. Impor menurut Asal", tabel: "t5",
      sebelum: [{ id: "b5p1", teks:
        `${nm(ngI[0])} menjadi kontributor impor terbesar pada bulan ${B} ${Y} dengan nilai impor sebesar ${usd(v(ngI[0]))} dan berkontribusi pada total nilai impor sebesar ${angka(pc(v(ngI[0]) * J, I.cur))} persen. ` +
        `Kemudian, ${nm(ngI[1])} menjadi urutan kedua mitra impor utama menurut nilai yaitu sebesar ${usd(v(ngI[1]))} atau memiliki kontribusi sebesar ${angka(pc(v(ngI[1]) * J, I.cur))} persen. ` +
        `Pada posisi ketiga, ${nm(ngI[2])} menyumbang nilai impor sebesar ${angka(pc(v(ngI[2]) * J, I.cur))} persen dengan nilai yang diperoleh sebesar ${usd(v(ngI[2]))}. ` +
        `Sementara itu, nilai impor dari asal lainnya jika diakumulasikan bernilai ${angka(lainI)} persen.` }],
      sesudah: [{ id: "b5p2", teks:
        (naikI && naikI.d > 0 ? `Dibandingkan dengan ${B} ${L}, peningkatan terbesar nilai impor tercatat pada transaksi dengan ${nm(naikI.b)}, yang meningkat sebesar ${usd(naikI.d)}. ` : "") +
        `Hingga bulan ${B}, secara kumulatif, impor terbesar berasal dari ${nm(ngIc[0])} senilai ${usd(v(ngIc[0], "cum"))} yang memiliki kontribusi ${angka(pc(v(ngIc[0], "cum") * J, I.cum))} persen. ` +
        `Selanjutnya, negara ${nm(ngIc[1])} memiliki nilai impor senilai ${usd(v(ngIc[1], "cum"))} dan memiliki kontribusi sebesar ${angka(pc(v(ngIc[1], "cum") * J, I.cum))} persen. ` +
        `${nm(ngIc[2])} merupakan negara ketiga yang memiliki kontribusi sebesar ${angka(pc(v(ngIc[2], "cum") * J, I.cum))} persen dengan nilai kumulatif impor sampai dengan bulan ${B} adalah sebesar ${usd(v(ngIc[2], "cum"))}.` }],
    },
    {
      id: "b6", judul: "6. Impor menurut Pelabuhan/Bandara Bongkar", tabel: "t6",
      sebelum: [{ id: "b6p1", teks:
        `Pada kegiatan impor bulan ${B} ${Y}, Pelabuhan ${nm(plI[0])} menjadi pelabuhan dengan nilai impor terbesar, mencapai ${usd(v(plI[0]))} atau ${angka(pc(v(plI[0]) * J, I.cur))} persen dari total nilai impor. ` +
        `Dari sisi volume muatan yang diangkut, pelabuhan ini telah melakukan bongkar muatan sebesar ${angka(w(plI[0]))} ribu ton. ` +
        (plI[1] ? `Pada posisi kedua, pelabuhan ${nm(plI[1])} melakukan bongkar impor dengan nilai sebesar ${usd(v(plI[1]))} dengan volume muatan yang dibongkar adalah sebesar ${angka(w(plI[1]))} ribu ton. ` : "") +
        `Secara kumulatif sejak Januari ${Y} tercatat sebesar ${usd(v(plIc[0], "cum"))} nilai impor berasal dari pelabuhan ${nm(plIc[0])}.` }],
      sesudah: [],
    },
    {
      id: "b7", judul: "7. Neraca Perdagangan",
      sebelum: [{ id: "b7p1", teks:
        `Pada ${B} ${Y}, Neraca Perdagangan Sulawesi Tengah mengalami ${sd(np)} dari sisi nilai sebesar ${usd(np)}. ` +
        `Secara kumulatif, total ${sd(npCum)} dari sisi nilai yang diperoleh Sulawesi Tengah selama periode ${kum2} adalah sebesar ${usd(npCum)}` +
        (Math.sign(npCum) === Math.sign(npCumL) || npCumL === 0
          ? ` dan mengalami ${arah(Math.abs(npCum) - Math.abs(npCumL), "kenaikan", "penurunan")} sebesar ${usd(Math.abs(npCum) - Math.abs(npCumL))} dibandingkan periode yang sama pada tahun sebelumnya. `
          : `, berbalik dari ${sd(npCumL)} sebesar ${usd(npCumL)} pada periode yang sama tahun sebelumnya. `) +
        `Secara umum, selama periode ${B} ${L} hingga ${B} ${Y} kedua aktivitas yang menyusun neraca perdagangan ini, ekspor dan impor, mengalami fluktuasi yang beragam untuk setiap bulannya.` }],
      tabel: "g1",
      sesudah: [],
    },
  ];

  const infografis = [
    { label: `Neraca Perdagangan ${B} ${Y}`, nilai: `${sd(np)} US$${angka(np)} juta` },
    { label: `Perubahan neraca dibanding ${B} ${L} (y-on-y)`, nilai: `${growth(np, npL) >= 0 ? "" : "-"}${angka(growth(np, npL))}%` },
    { label: `Nilai Ekspor (Juta US$) ${p.lCur} | ${p.lPrev} | ${p.lYoy}`, nilai: `${angka(E.cur / J)} | ${angka(E.prev / J)} | ${angka(E.yoy / J)}` },
    { label: `Nilai Impor (Juta US$) ${p.lCur} | ${p.lPrev} | ${p.lYoy}`, nilai: `${angka(I.cur / J)} | ${angka(I.prev / J)} | ${angka(I.yoy / J)}` },
    { label: "3 komoditas utama ekspor (dalam juta)", nilai: hsE.map((b) => `${b.label} US$${angka(v(b))}`).join("; ") },
    { label: "3 komoditas utama impor (dalam juta)", nilai: hsI.map((b) => `${b.label} US$${angka(v(b))}`).join("; ") },
    { label: `5 negara tujuan ekspor utama, ${B} ${Y} (dalam juta)`, nilai: ngE.map((b) => `${b.label} US$${angka(v(b))}`).join("; ") },
    { label: `5 negara asal impor utama, ${B} ${Y} (dalam juta)`, nilai: ngI.map((b) => `${b.label} US$${angka(v(b))}`).join("; ") },
  ];

  return { judul: `Perkembangan Ekspor dan Impor Sulawesi Tengah ${B} ${Y}`, sorotan, poinEkspor, poinImpor, pengantar, bagian, infografis };
}

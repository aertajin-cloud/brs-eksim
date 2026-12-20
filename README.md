# Penyusun BRS Ekspor Impor — BPS Provinsi Sulawesi Tengah

Aplikasi web (Next.js + Postgres) untuk menyusun **Berita Resmi Statistik Perkembangan Ekspor dan Impor Sulawesi Tengah**
dari file DBF bulanan, menggantikan LK *Ekspor Impor Sulteng-series master*.

Setelah login, menunya hanya empat:

| Menu | Isi |
|---|---|
| **Unggah DBF** | Pilih *Ekspor* atau *Impor*, pilih file .DBF. File dibaca di peramban (tidak terbatas ukuran unggah server), kolom dikenali otomatis (YEAR, MTH, KODE_HS, PODAL5, NEWCTRYCOD, NETTO, FOB/CIF/NILAI, ORIG2, PROVORIG) dan bisa diubah manual. Ada pratinjau, cek kode yang tidak ada di master, serta saringan provinsi asal 72 (ekspor) / pelabuhan 72xxx (impor). Unggah ulang periode yang sama = mengganti data periode itu. |
| **Penyusunan BRS** | Pilih bulan data, nomor BRS, tanggal rilis. Naskah lengkap (sorotan, poin A/B, bagian 1–7) dan Tabel 1–6 + Gambar 1 tersusun otomatis mengikuti BRS yang sudah rilis. Setiap paragraf punya tombol **Salin**, setiap tabel punya **Salin angka (InDesign)** dan **Salin tabel + label**. Unduhan: **naskah Word (.docx)** dan **tabel InDesign (.xlsx)** (satu sheet per tabel, angka berupa teks berformat BRS `1.234,56` / `-`, plus sheet angka numerik dan angka infografis). File InDesign tidak dibuat. |
| **Dashboard Ekspor Impor** | KPI ekspor, impor, neraca (m-to-m, y-on-y, c-to-c), grafik neraca 13 bulan, perbandingan bulanan 3 tahun, rincian top-N ekspor & impor menurut HS2, HS4, negara, pelabuhan, benua, migas, sektor, golongan penggunaan barang, moda. |
| **Pivot** | Tabel pivot bebas seperti NITS: data ekspor/impor/keduanya, baris × kolom, beberapa ukuran, filter HS & pencarian, rincian HS8, unduh Excel. |

Admin juga punya **Pengaturan BRS** (daftar 10 utama tetap per tahun, urutan & nama pelabuhan tabel 3/6, nama negara Bahasa Indonesia) dan **Pengguna** — tautannya di kotak nama pengguna, bukan di menu.

## Cara hitung (disamakan dengan LK)

- **Ekspor** = semua baris DBF ekspor barang asal Sulawesi Tengah (pelabuhan muat di mana pun). *Melalui Sulawesi Tengah* = pelabuhan kode 72xxx, *Melalui Provinsi Lain* = Total − Sulawesi Tengah.
- **Impor** = baris DBF impor lewat pelabuhan bongkar di Sulawesi Tengah.
- Nilai dalam juta US$, volume = berat bersih ÷ 10⁶ (ribu ton). Nilai dibulatkan 2 desimal per kode (HS2 / negara / pelabuhan) dulu, lalu dijumlahkan dan dihitung perubahannya, seperti LK.
- Tabel 1, 2, 4, 5 memakai **daftar 10 utama tetap** per tahun (bawaan 2026 sesuai LK). Kalau daftar tahun itu kosong atau dipilih mode *Otomatis*, dipakai 10 terbesar kumulatif. Halaman Penyusunan memberi catatan bila ada kode di luar daftar yang nilainya lebih besar dari anggota terkecil daftar.
- Pelabuhan Sulteng digabung menurut **nama BRS** (Kolonodale = 72005 + 72871, Pantoloan = 72877 + 72878, Donggala = 72863 + 72876).
- Naskah: peringkat komoditas/negara/pelabuhan memakai nilai bulan berjalan, persentase peranan juga terhadap total bulan berjalan; paragraf kumulatif memakai nilai kumulatif.

`npm run verify` membandingkan hasil aplikasi dengan angka BRS No. 62/10/72/Th. XXIX (Agustus 2026): **203 dari 207 sel cocok**. Empat sel yang berbeda 0,01–0,02 ada di baris Pantoloan (gabungan dua kode pelabuhan, di LK pembulatannya tidak konsisten).

## Deploy ke Vercel (sekali saja)

1. Buat repo GitHub **private** baru, isi dengan folder ini, lalu di Vercel: **Add New → Project → Import** repo tersebut.
2. Di proyek Vercel: **Storage → Create Database → Neon (Postgres)** → hubungkan ke proyek (centang Production). `DATABASE_URL` terisi otomatis. Boleh memakai database Neon yang sama dengan NITS: semua tabel aplikasi ini ada di schema `brs_eksim` sendiri, jadi tidak bercampur.
3. **Settings → Environment Variables**: tambah `AUTH_SECRET` berisi teks acak ≥ 32 karakter.
4. **Deploy** (atau Redeploy setelah langkah 2–3).
5. Buka alamat aplikasi → otomatis ke **Penyiapan awal**: isi akun admin, centang impor data historis LK (Jan 2024–Okt 2026) → selesai.

## Jalankan lokal

```bash
npm install
cp .env.example .env.local   # isi DATABASE_URL & AUTH_SECRET
npm run dev                  # http://localhost:3000
npm run verify               # cocokkan dengan BRS Agustus 2026 (setelah penyiapan awal + data historis)
```

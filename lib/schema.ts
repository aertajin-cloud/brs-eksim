export const SCHEMA_SQL = `
create schema if not exists brs_eksim;
create table if not exists brs_eksim.users (
  id serial primary key,
  username text unique not null,
  nama text not null default '',
  password_hash text not null,
  role text not null default 'user' check (role in ('admin','user')),
  created_at timestamptz not null default now()
);

create table if not exists brs_eksim.settings (
  key text primary key,
  value text not null
);

create table if not exists brs_eksim.m_hs (
  versi text not null,            -- 'HS22' atau 'HS17'
  hs8 text not null,
  deskripsi text,
  jenis text,                     -- Migas / Non Migas
  klasifikasi text,               -- sektor (SECDESC)
  jenis2 text,                    -- BRSDESC
  jenis3 text,                    -- COMGRPDESC
  kel_impor text,                 -- golongan penggunaan barang (BEC) untuk impor
  primary key (versi, hs8)
);

create table if not exists brs_eksim.m_pelabuhan (
  kode_num text primary key,
  kode_prop text,
  nama_propinsi text,
  kode_huruf text,
  nama text,
  moda text,
  nama_brs text                   -- nama di tabel BRS (pelabuhan Sulteng); kode yang sama namanya digabung
);

create table if not exists brs_eksim.m_propinsi (
  kode text primary key,
  nama text
);

create table if not exists brs_eksim.m_negara (
  kode_num text primary key,
  kode_huruf text,
  nama text,
  keterangan text,
  benua text,
  ket_tambahan text,
  nama_id text                    -- nama Bahasa Indonesia untuk naskah BRS
);

create table if not exists brs_eksim.m_hs_indonesia (
  hs2 text primary key,
  nama text not null
);

create table if not exists brs_eksim.uploads (
  id serial primary key,
  arus char(1) not null check (arus in ('E','I')),
  nama_file text not null,
  periode text,
  jumlah_baris int not null default 0,
  total_nilai double precision,
  user_id int references brs_eksim.users(id) on delete set null,
  sumber text not null default 'dbf',
  created_at timestamptz not null default now()
);

create table if not exists brs_eksim.entri (
  id bigserial primary key,
  arus char(1) not null check (arus in ('E','I')),
  tahun int not null,
  bulan int not null,
  pelabuhan text,
  hs8 text not null,
  negara text,
  berat double precision not null default 0,
  nilai double precision not null default 0,
  propasal text,
  provorigin text,
  upload_id int references brs_eksim.uploads(id) on delete set null
);
create index if not exists entri_periode on brs_eksim.entri (arus, tahun, bulan);

create or replace view brs_eksim.v_entri as
select
  e.id, e.arus, e.tahun, e.bulan,
  left(e.pelabuhan, 2) as propinsi,
  pr.nama as prop_id,
  e.pelabuhan,
  p.nama as pelabuhan_id,
  p.moda,
  coalesce(p.nama_brs, case when left(e.pelabuhan, 2) = '72' then initcap(p.nama) end) as pelabuhan_brs,
  e.hs8,
  left(e.hs8, 2) as hs2,
  case when e.tahun * 100 + e.bulan < 202204 then coalesce(h17.deskripsi, h22.deskripsi) else coalesce(h22.deskripsi, h17.deskripsi) end as hs_id,
  hi.nama as hs_indonesia,
  e.negara,
  n.nama as negara_en,
  coalesce(n.nama_id, n.nama) as negara_id,
  n.benua,
  e.berat, e.nilai, e.propasal, e.provorigin,
  case when e.tahun * 100 + e.bulan < 202204 then coalesce(h17.jenis, h22.jenis) else coalesce(h22.jenis, h17.jenis) end as jenis,
  case when e.tahun * 100 + e.bulan < 202204 then coalesce(h17.klasifikasi, h22.klasifikasi) else coalesce(h22.klasifikasi, h17.klasifikasi) end as klasifikasi,
  case when e.tahun * 100 + e.bulan < 202204 then coalesce(h17.jenis3, h22.jenis3) else coalesce(h22.jenis3, h17.jenis3) end as jenis3,
  coalesce(h22.kel_impor, h17.kel_impor) as kel_impor,
  e.upload_id
from brs_eksim.entri e
left join brs_eksim.m_propinsi pr on pr.kode = left(e.pelabuhan, 2)
left join brs_eksim.m_pelabuhan p on p.kode_num = e.pelabuhan
left join brs_eksim.m_hs h22 on h22.versi = 'HS22' and h22.hs8 = e.hs8
left join brs_eksim.m_hs h17 on h17.versi = 'HS17' and h17.hs8 = e.hs8
left join brs_eksim.m_hs_indonesia hi on hi.hs2 = left(e.hs8, 2)
left join brs_eksim.m_negara n on n.kode_num = e.negara;
`;

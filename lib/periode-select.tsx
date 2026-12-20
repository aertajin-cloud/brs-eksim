"use client";

/** Pilihan bulan data: mengganti periode langsung menyusun ulang (nomor & tanggal kembali ke bawaan). */
export function PeriodeSelect({ value, options }: { value: string; options: { v: string; label: string }[] }) {
  return (
    <select
      name="periode"
      defaultValue={value}
      onChange={(e) => {
        const f = e.currentTarget.form!;
        const [t, b] = e.currentTarget.value.split("-");
        (f.elements.namedItem("tahun") as HTMLInputElement).value = t;
        (f.elements.namedItem("bulan") as HTMLInputElement).value = b;
        (f.elements.namedItem("nomor") as HTMLInputElement).value = "";
        (f.elements.namedItem("tanggal") as HTMLInputElement).value = "";
        f.requestSubmit();
      }}
    >
      {options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
    </select>
  );
}

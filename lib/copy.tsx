"use client";
import { useState } from "react";

/** Tombol salin ke papan klip. */
export function Salin({ teks, label = "Salin", kecil = true }: { teks: string; label?: string; kecil?: boolean }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className={"copy" + (kecil ? " kecil" : "") + (ok ? " ok" : "")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(teks);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = teks; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
        }
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
    >
      {ok ? "Tersalin ✓" : label}
    </button>
  );
}

"use client";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";

/** Form yang langsung memperbarui tabel saat pilihan berubah (tanpa tombol kirim). */
export function AutoForm({ children, maxYears = 0 }: { children: React.ReactNode; maxYears?: number }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const go = () => {
    const fd = new FormData(ref.current!);
    const q = new URLSearchParams();
    for (const [k, v] of fd.entries()) if (typeof v === "string" && v !== "") q.append(k, v);
    start(() => router.replace(`?${q}`, { scroll: false }));
  };
  return (
    <form
      ref={ref}
      className={"card pivot-form" + (pending ? " loading" : "")}
      onChange={(e) => {
        const t = e.target as unknown as HTMLInputElement;
        if (t.type === "text" || t.type === "search") return; // teks: kirim dengan Enter
        if (maxYears && t.name === "th" && ref.current!.querySelectorAll('input[name="th"]:checked').length === 0) t.checked = true;
        go();
      }}
      onSubmit={(e) => { e.preventDefault(); go(); }}
    >
      {children}
      {pending && <div className="pivot-loading">Memuat…</div>}
    </form>
  );
}

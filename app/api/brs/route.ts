import { type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { buatDocx } from "@/lib/docx";
import { bacaParams, siapkanBrs } from "@/lib/siapkan";
import { buatXlsx } from "@/lib/xlsx-brs";

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (!(await getSession())) return new Response("Belum login", { status: 401 });
  const sp: Record<string, string> = Object.fromEntries(req.nextUrl.searchParams.entries());
  const { prm } = await bacaParams(sp);
  const { d, naskah, tabel, meta, namaFile } = await siapkanBrs(prm);
  if (sp.jenis === "xlsx") {
    const buf = await buatXlsx(d, naskah, tabel, meta);
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${namaFile} - Tabel InDesign.xlsx"`,
      },
    });
  }
  const buf = await buatDocx(d, naskah, Object.fromEntries(tabel.map((t) => [t.id, t])), meta);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${namaFile} - Naskah.docx"`,
    },
  });
}

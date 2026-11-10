import { and, isNotNull, isNull } from "drizzle-orm";
import QRCode from "qrcode";
import { db } from "@/db";
import { items } from "@/db/schema";
import { PrintButton } from "@/components/print-button";

export const metadata = { title: "QR nalepke" };

export default async function LabelsPage({ searchParams }: { searchParams: Promise<{ vrsta?: string }> }) {
  const { vrsta } = await searchParams;
  const rows = (await db.select().from(items).where(and(isNull(items.deletedAt), isNotNull(items.qrCode))).orderBy(items.type, items.name))
    .filter((i) => !vrsta || (vrsta === "oprema" ? i.type === "event" : i.type === "bike"));
  const svgs = await Promise.all(rows.map((i) => QRCode.toString(i.qrCode!, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1e1f22", light: "#00000000" } })));
  return (
    <main className="page stack-lg">
      <div className="page-head no-print" style={{ marginBottom: 0 }}>
        <div><h1 className="display">QR nalepke</h1><p className="data">{rows.length} nalepk</p></div>
        <div className="row">
          <a className="chip" aria-pressed={!vrsta} href="/admin/qr" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>Vse</a>
          <a className="chip" aria-pressed={vrsta === "kolesa"} href="/admin/qr?vrsta=kolesa" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>Kolesa</a>
          <a className="chip" aria-pressed={vrsta === "oprema"} href="/admin/qr?vrsta=oprema" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>Oprema</a>
          <PrintButton />
        </div>
      </div>
      <div className="labels">
        {rows.map((i, n) => (
          <article key={i.id} className="label">
            <img src="/brand/proloco-petrol.svg" alt="Proloco Trade" />
            <span dangerouslySetInnerHTML={{ __html: svgs[n] }} />
            <b>{i.name}</b>
            <span className="data">{i.code}{i.type === "bike" && i.size ? ` · ${i.size}` : ""}</span>
          </article>
        ))}
      </div>
    </main>
  );
}

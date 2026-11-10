import { eq } from "drizzle-orm";
import { db } from "@/db";
import { items, photos } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { savePhoto } from "@/lib/storage";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function looksLike(type: string, b: Uint8Array) {
  if (type === "image/jpeg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (type === "image/png") return [0x89, 0x50, 0x4e, 0x47].every((v, i) => b[i] === v);
  return String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP";
}

/** Upload of one damage photo. Returns its id for the inspection form. */
export async function POST(request: Request) {
  const user = await currentUser();
  if (user?.role !== "admin") return Response.json({ error: "Fotografije lahko dodaja samo skrbnik." }, { status: 403 });
  const form = await request.formData();
  const file = form.get("file"), itemId = String(form.get("itemId") ?? "");
  if (!(file instanceof File) || !TYPES[file.type]) return Response.json({ error: "Izberite fotografijo JPG, PNG ali WebP." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "Fotografija je večja od 5 MB." }, { status: 413 });
  const [item] = await db.select({ id: items.id }).from(items).where(eq(items.id, itemId));
  if (!item) return Response.json({ error: "Artikel ne obstaja." }, { status: 404 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!looksLike(file.type, bytes)) return Response.json({ error: "Datoteka ni veljavna fotografija." }, { status: 400 });
  const id = crypto.randomUUID();
  const pathname = `damage-photos/${itemId}/${id}.${TYPES[file.type]}`;
  await savePhoto(pathname, bytes, file.type);
  await db.insert(photos).values({ id, itemId, pathname, contentType: file.type, size: bytes.length, createdBy: user.id });
  return Response.json({ id, url: `/api/photos/${id}` });
}

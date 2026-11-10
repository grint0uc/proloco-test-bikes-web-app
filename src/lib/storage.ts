import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { get, put } from "@vercel/blob";

// Damage photos are private. On Vercel they go to a private Blob store; without a
// Blob token (local development) they are written to .data/uploads.
const LOCAL_DIR = path.join(process.cwd(), ".data", "uploads");
const useBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;

export async function savePhoto(pathname: string, bytes: Uint8Array, contentType: string) {
  if (useBlob()) {
    await put(pathname, Buffer.from(bytes), { access: "private", contentType, addRandomSuffix: false });
    return;
  }
  const file = path.join(LOCAL_DIR, pathname);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
}

export async function readPhoto(pathname: string): Promise<ReadableStream | Uint8Array | null> {
  if (useBlob()) {
    const result = await get(pathname, { access: "private" });
    return result && result.statusCode === 200 ? result.stream : null;
  }
  try {
    return new Uint8Array(await readFile(path.join(LOCAL_DIR, pathname)));
  } catch {
    return null;
  }
}

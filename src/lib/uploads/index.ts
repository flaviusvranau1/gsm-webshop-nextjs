import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Upload seam — local disk in demo (public/uploads, gitignored), Vercel
 * Blob at go-live. Files are stored under a SERVER-GENERATED name; the
 * magic-byte validation lands in the hardening phase.
 */
export interface UploadResult {
  url: string;
}

const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Content is validated by MAGIC BYTES, never by the client-sent MIME type
 * (trivially spoofable). SVG is deliberately NOT accepted from uploads —
 * it can carry scripts; the seed's placeholder SVGs are repo-owned assets.
 */
function sniffImage(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (
    buf.length > 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  )
    return "webp";
  return null;
}

export async function saveProductImage(file: File): Promise<UploadResult> {
  if (file.size > MAX_BYTES) throw new Error("Imaginea depășește 8 MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  const ext = sniffImage(buf);
  if (!ext) throw new Error("Fișierul nu este o imagine JPG/PNG/WebP validă.");
  const name = `${randomBytes(12).toString("hex")}.${ext}`;

  // Vercel Blob activates on its token (go-live); local disk otherwise.
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`products/${name}`, buf, {
      access: "public",
      contentType: `image/${ext === "jpg" ? "jpeg" : ext}`,
    });
    return { url: blob.url };
  }
  const dir = path.join(process.cwd(), "public", "uploads");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), buf);
  return { url: `/uploads/${name}` };
}

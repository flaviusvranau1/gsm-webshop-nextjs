import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Upload seam: Blob path (mocked SDK) + magic-byte gate. Local-disk path
 *  is exercised daily by the demo admin, not re-tested here. */

const put = vi.fn();
vi.mock("@vercel/blob", () => ({ put: (...a: unknown[]) => put(...a) }));

import { saveProductImage } from "../index";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);

function asFile(buf: Buffer, name = "a.png"): File {
  return new File([new Uint8Array(buf)], name, { type: "image/png" });
}

describe("saveProductImage (Blob path)", () => {
  beforeEach(() => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_test");
    put.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("uploads to Vercel Blob under a server-generated name and returns its url", async () => {
    put.mockResolvedValue({ url: "https://blob.vercel-storage.com/products/abc.png" });

    const res = await saveProductImage(asFile(PNG_MAGIC));

    expect(put).toHaveBeenCalledTimes(1);
    const [pathname, , opts] = put.mock.calls[0];
    expect(String(pathname)).toMatch(/^products\/[0-9a-f]{24}\.png$/); // never the client filename
    expect(opts).toMatchObject({ access: "public", contentType: "image/png" });
    expect(res.url).toContain("blob.vercel-storage.com");
  });

  it("still rejects non-images by magic bytes (client MIME is ignored)", async () => {
    const fake = asFile(Buffer.from("<script>alert(1)</script> pretending to be png"));
    await expect(saveProductImage(fake)).rejects.toThrow(/JPG\/PNG\/WebP/);
    expect(put).not.toHaveBeenCalled();
  });
});

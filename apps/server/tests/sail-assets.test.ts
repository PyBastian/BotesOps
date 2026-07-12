import { createHash } from "node:crypto";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  SailAssetError,
  SailAssetStore,
  detectImageMime,
  type SailAssetStoreOptions,
} from "../src/assets/SailAssetStore.js";

const token = "workshop-client-123456";
const options = (
  overrides: Partial<SailAssetStoreOptions> = {},
): SailAssetStoreOptions => ({
  allowedMimeTypes: ["image/png", "image/jpeg", "image/webp"],
  maximumSourceBytes: 1024 * 1024,
  maximumProcessedBytes: 1024 * 1024,
  maximumDimensions: 128,
  outputDimensions: 64,
  uploadRateLimit: 10,
  uploadRateWindowMs: 1000,
  uploadCountLimit: 20,
  assetExpiryMs: 1000,
  storageCapBytes: 4 * 1024 * 1024,
  maximumConcurrentProcessing: 2,
  cleanupIntervalMs: 60_000,
  ...overrides,
});

const image = (width = 32, height = 24, red = 120) =>
  sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: red, g: 40, b: 80, alpha: 1 },
    },
  })
    .png()
    .toBuffer();

describe("ephemeral sail assets", () => {
  it("re-encodes, hashes and deduplicates accepted images", async () => {
    const store = new SailAssetStore(options());
    const source = await image();
    const first = await store.upload(source, "image/png", token);
    const second = await store.upload(source, "image/png", token);
    const asset = store.get(first.assetId);
    expect(first.deduplicated).toBe(false);
    expect(second).toMatchObject({
      assetId: first.assetId,
      deduplicated: true,
    });
    expect(asset?.mimeType).toBe("image/webp");
    expect(detectImageMime(asset!.bytes)).toBe("image/webp");
    expect(createHash("sha256").update(asset!.bytes).digest("hex")).toBe(
      first.assetId,
    );
    expect(store.stats()).toMatchObject({ assetCount: 1 });
  });

  it("applies orientation and strips source metadata while re-encoding", async () => {
    const source = await sharp({
      create: {
        width: 10,
        height: 20,
        channels: 3,
        background: { r: 10, g: 20, b: 30 },
      },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const store = new SailAssetStore(options());
    const uploaded = await store.upload(source, "image/jpeg", token);
    const metadata = await sharp(store.get(uploaded.assetId)!.bytes).metadata();
    expect([uploaded.width, uploaded.height]).toEqual([20, 10]);
    expect(metadata.exif).toBeUndefined();
  });

  it("rejects MIME spoofing, unsupported content and oversized dimensions", async () => {
    const store = new SailAssetStore(options());
    const source = await image();
    await expect(
      store.upload(source, "image/jpeg", token),
    ).rejects.toMatchObject({ status: 415, code: "mime_mismatch" });
    await expect(
      store.upload(Buffer.from("<svg></svg>"), "image/svg+xml", token),
    ).rejects.toMatchObject({ status: 415, code: "unsupported_image_type" });
    await expect(
      store.upload(await image(129, 1), "image/png", token),
    ).rejects.toMatchObject({ status: 422, code: "invalid_dimensions" });
  });

  it("enforces per-client rate, count and processing limits", async () => {
    let now = 0;
    const source = await image();
    const rateLimited = new SailAssetStore(
      options({ now: () => now, uploadRateLimit: 1 }),
    );
    await rateLimited.upload(source, "image/png", token);
    await expect(
      rateLimited.upload(source, "image/png", token),
    ).rejects.toMatchObject({ status: 429, code: "rate_limited" });

    const countLimited = new SailAssetStore(
      options({ now: () => now, uploadRateLimit: 10, uploadCountLimit: 2 }),
    );
    await countLimited.upload(source, "image/png", token);
    now += 1001;
    await countLimited.upload(await image(32, 24, 121), "image/png", token);
    now += 1001;
    await expect(
      countLimited.upload(await image(32, 24, 122), "image/png", token),
    ).rejects.toMatchObject({ status: 429, code: "upload_limit_reached" });

    const busy = new SailAssetStore(
      options({ maximumConcurrentProcessing: 1 }),
    );
    const first = busy.upload(source, "image/png", token);
    await expect(busy.upload(source, "image/png", token)).rejects.toMatchObject(
      { status: 503, code: "processing_busy" },
    );
    await first;
  });

  it("keeps referenced assets and expires them after release", async () => {
    let now = 0;
    const store = new SailAssetStore(options({ now: () => now }));
    const uploaded = await store.upload(await image(), "image/png", token);
    expect(store.retain(uploaded.assetId)).toBe(true);
    now = 2000;
    store.cleanup();
    expect(store.has(uploaded.assetId)).toBe(true);
    store.release(uploaded.assetId);
    now = 3001;
    store.cleanup();
    expect(store.has(uploaded.assetId)).toBe(false);
  });

  it("returns clear client-token and source-size errors", async () => {
    const store = new SailAssetStore(options({ maximumSourceBytes: 8 }));
    await expect(
      store.upload(Buffer.from([0x89]), "image/png", "short"),
    ).rejects.toEqual(
      expect.objectContaining<SailAssetError>({
        status: 400,
        code: "invalid_client_token",
      }),
    );
    await expect(
      store.upload(Buffer.alloc(9), "image/png", token),
    ).rejects.toMatchObject({ status: 413, code: "source_too_large" });

    const full = new SailAssetStore(options({ storageCapBytes: 1 }));
    await expect(
      full.upload(await image(), "image/png", token),
    ).rejects.toMatchObject({ status: 507, code: "storage_capacity" });
  });
});
